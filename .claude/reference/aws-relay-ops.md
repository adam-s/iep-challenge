# aws-relay-ops

Operational runbook for the `iep.volat.io` cloud relay. Coding agents and
humans run these commands — they pause/resume/redeploy/teardown the AWS
stack that backs phone capture.

The relay is one ECS Fargate task behind an ALB. The Electron app on the
teacher's laptop opens an outbound WebSocket to `wss://iep.volat.io`; the
phone scans a QR, loads the SPA from `https://iep.volat.io/m`, and posts
encrypted envelopes back through the same domain. Local SQLite never
leaves the laptop. Architecture detail: [`temp/relay-sequence.md`](../../temp/relay-sequence.md).

## TL;DR — the three commands

```bash
# Pause (stop paying for Fargate; keeps ALB)
aws ecs update-service --cluster iep-relay --service iep-relay --desired-count 0

# Resume
aws ecs update-service --cluster iep-relay --service iep-relay --desired-count 1

# Status
aws ecs describe-services --cluster iep-relay --services iep-relay \
  --query 'services[0].{desired:desiredCount,running:runningCount,pending:pendingCount}'
```

Resume takes ~90 s before health-check passes. Cost while paused:
**~$16/mo** (ALB only). Cost while running: **~$34–40/mo** (see "Cost
levers" below).

## What's deployed (us-east-1, account 703475444615)

| Resource | Name / ID lookup |
|---|---|
| ECR repo | `iep-relay` |
| ECS cluster | `iep-relay` |
| ECS service | `iep-relay` |
| Task family | `iep-relay` (latest active revision) |
| ALB | `iep-relay-alb` |
| Target group | `iep-relay-tg` (port 8080, healthcheck `/healthz`) |
| Security groups | `iep-relay-alb-sg`, `iep-relay-task-sg` |
| ACM cert | for `iep.volat.io`, attached to ALB HTTPS:443 |
| Route 53 | `iep.volat.io.` ALIAS A → ALB DNS |
| Task execution role | `IEPRelayECSTaskExecutionRole` |
| CloudWatch log group | `/ecs/iep-relay` |

Look up live ARNs/DNS:

```bash
aws ecs describe-services --cluster iep-relay --services iep-relay \
  --query 'services[0].{td:taskDefinition,desired:desiredCount,running:runningCount}'

aws elbv2 describe-load-balancers --names iep-relay-alb \
  --query 'LoadBalancers[0].{arn:LoadBalancerArn,dns:DNSName,zone:CanonicalHostedZoneId}'

aws elbv2 describe-target-groups --names iep-relay-tg \
  --query 'TargetGroups[0].{arn:TargetGroupArn}'

aws elbv2 describe-target-health \
  --target-group-arn "$(aws elbv2 describe-target-groups --names iep-relay-tg --query 'TargetGroups[0].TargetGroupArn' --output text)" \
  --query 'TargetHealthDescriptions[].TargetHealth.State'
```

## Pause / resume — full check

```bash
# 1. Pause
aws ecs update-service --cluster iep-relay --service iep-relay --desired-count 0

# 2. Wait for the ALB target to disappear (drain + deregister ≈ 30–60 s)
TG=$(aws elbv2 describe-target-groups --names iep-relay-tg --query 'TargetGroups[0].TargetGroupArn' --output text)
until [ -z "$(aws elbv2 describe-target-health --target-group-arn $TG --query 'TargetHealthDescriptions[].TargetHealth.State' --output text)" ]; do sleep 5; done

# 3. Verify: 503 from ALB (no healthy upstreams)
curl -s -o /dev/null -w "%{http_code}\n" https://iep.volat.io/healthz   # → 503

# Resume
aws ecs update-service --cluster iep-relay --service iep-relay --desired-count 1

# Wait for healthy
until aws elbv2 describe-target-health --target-group-arn $TG --query 'TargetHealthDescriptions[].TargetHealth.State' --output text | grep -qw healthy; do sleep 10; done

# Verify
curl -s -o /dev/null -w "%{http_code}\n" https://iep.volat.io/healthz   # → 200
```

When resumed, the laptop's `relay-client.cjs` auto-reconnects via its
2-second backoff loop — no Electron restart needed.

## Smoke test the whole stack

From the repo root, with `pnpm dev:next` running locally on :3030:

```bash
cd apps/relay
IEP_RELAY_URL=wss://iep.volat.io pnpm test:phone \
  --label=smoke \
  --relay=wss://iep.volat.io \
  --web=https://iep.volat.io/m \
  --next=http://localhost:3030
```

Snapshots land in `apps/relay/.snapshots/smoke/`. Final line should read
`PASS` and a `[verify] assessment row found:` line.

## Redeploy after a code change

```bash
# 1. Build + push the new image (from repo root)
aws ecr get-login-password --region us-east-1 | \
  docker login --username AWS --password-stdin 703475444615.dkr.ecr.us-east-1.amazonaws.com

docker buildx build --platform linux/amd64 \
  -f apps/relay/Dockerfile \
  -t 703475444615.dkr.ecr.us-east-1.amazonaws.com/iep-relay:latest --push .

# 2. Force the service to pull the new image
aws ecs update-service --cluster iep-relay --service iep-relay --force-new-deployment

# 3. Wait healthy
TG=$(aws elbv2 describe-target-groups --names iep-relay-tg --query 'TargetGroups[0].TargetGroupArn' --output text)
until aws elbv2 describe-target-health --target-group-arn $TG --query 'TargetHealthDescriptions[].TargetHealth.State' --output text | grep -qw healthy; do sleep 10; done
```

Image tag is mutable (`:latest`). To pin a deploy, push `:vN` and update
the task definition's `containerDefinitions[].image`.

## Cost levers

- **Running 24/7**: ~$34–40/mo (ALB $16–22 + Fargate $18).
- **Paused (`desiredCount=0`)**: ~$16/mo (ALB floor only).
- **Smallest Fargate (0.25 vCPU / 0.5 GB)**: cuts Fargate to ~$9/mo. Edit
  the task definition's `cpu` and `memory`, register a new revision,
  update the service. The relay is a forwarder — it's not CPU-bound.
- **Full teardown**: ~$0/mo. ECR storage (~$0.08/mo) and Route 53 records
  remain. See below.

## Full teardown (back to ~$0)

Order matters — services must be drained before the LB can be deleted.

```bash
# 1. Drain + delete the ECS service
aws ecs update-service --cluster iep-relay --service iep-relay --desired-count 0
aws ecs wait services-stable --cluster iep-relay --services iep-relay
aws ecs delete-service --cluster iep-relay --service iep-relay --force

# 2. Delete the cluster
aws ecs delete-cluster --cluster iep-relay

# 3. Delete the ALB + target group
ALB=$(aws elbv2 describe-load-balancers --names iep-relay-alb --query 'LoadBalancers[0].LoadBalancerArn' --output text)
aws elbv2 delete-load-balancer --load-balancer-arn $ALB
sleep 30
aws elbv2 delete-target-group --target-group-arn \
  "$(aws elbv2 describe-target-groups --names iep-relay-tg --query 'TargetGroups[0].TargetGroupArn' --output text)"

# 4. Delete security groups (LB SG first — task SG references it)
TASK_SG=$(aws ec2 describe-security-groups --filters Name=group-name,Values=iep-relay-task-sg --query 'SecurityGroups[0].GroupId' --output text)
ALB_SG=$(aws ec2 describe-security-groups --filters Name=group-name,Values=iep-relay-alb-sg --query 'SecurityGroups[0].GroupId' --output text)
aws ec2 delete-security-group --group-id $TASK_SG
aws ec2 delete-security-group --group-id $ALB_SG

# 5. Optional: remove Route 53 records (will break the domain until re-added)
#    iep.volat.io ALIAS A + _<hash>.iep.volat.io ACM validation CNAME
#    Look them up with:
aws route53 list-resource-record-sets --hosted-zone-id Z0801677SAGTMV58VR4X \
  --query 'ResourceRecordSets[?contains(Name, `iep.volat.io`)]'

# 6. Keep: ECR repo (~$0.08/mo image storage), ACM cert (free), CloudWatch log group.
#    Delete only if you want a fully clean account.
```

To rebuild from scratch later, follow ["Redeploy after a code
change"](#redeploy-after-a-code-change) (just an `aws ecs ... force-new-deployment` on the existing service is enough so long as you haven't deleted it).
For a from-zero rebuild, the sequence is: ECR push → security groups →
ALB + listener + target group → ECS cluster + task def + service → Route
53 A alias. The original sequence is in this conversation's transcript;
treat this section as the destructive-only path.

## Pointing local Electron at the cloud relay

From `apps/desktop/`:

```bash
pnpm dev:next                  # Next on :3030 — the DB owner
pnpm dev:electron:cloud        # Electron with IEP_RELAY_URL=wss://iep.volat.io
```

The `dev:electron:cloud` script in [`apps/desktop/package.json`](../../apps/desktop/package.json)
sets:

```
IEP_RELAY_URL=wss://iep.volat.io          # where Electron's WebSocket goes
IEP_RELAY_PUBLIC_URL=wss://iep.volat.io   # baked into the QR (phone's view)
IEP_WEB_URL=https://iep.volat.io/m         # baked into the QR (SPA URL)
```

`pnpm dev` (all local) still works — it just leaves those env vars
unset, which defaults everything to `localhost`.
