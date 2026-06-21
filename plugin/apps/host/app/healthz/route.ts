/**
 * /healthz — health summary endpoint.
 *
 * Returns the host's HealthChecker report as JSON. Used by Kubernetes
 * liveness/readiness probes once we deploy, and by anyone curious
 * whether the host's source + plugins are healthy.
 *
 * HTTP status maps from the report's overall status:
 *   ok       → 200
 *   degraded → 200 (still serving; surfacing the warning in body)
 *   fail     → 503
 */
import { getHost } from "@/boot";

export async function GET(): Promise<Response> {
  const { health } = await getHost();
  const report = await health.check();
  const httpStatus = report.status === "fail" ? 503 : 200;
  return new Response(JSON.stringify(report, null, 2), {
    status: httpStatus,
    headers: {
      "content-type": "application/json",
      "cache-control": "no-store",
    },
  });
}
