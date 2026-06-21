import { useEffect, useMemo, useRef, useState } from "react";
import type {
  CreateResultAck,
  InitResponse,
  PhoneGoal,
  PhoneStudent,
} from "@iep/protocol";
import { getWidget } from "@iep/widgets/registry";
import { PhoneRelay, readPairFromHash, type Status } from "./relay";

export function App() {
  const boot = useMemo(() => readPairFromHash(), []);
  if (!boot) return <LockedScreen />;
  return <Paired boot={boot} />;
}

function LockedScreen() {
  return (
    <Shell title="Locked">
      <Card>
        <p style={{ fontWeight: 500 }}>This link is missing its pair code.</p>
        <p style={{ marginTop: 8, color: "var(--muted)" }}>
          Open <span className="mono">Connect phone</span> on the desktop app
          and scan the QR with this device. The full link looks like{" "}
          <span className="mono">…/m#pair=…&amp;k=…&amp;r=…</span>.
        </p>
      </Card>
    </Shell>
  );
}

function Paired({ boot }: { boot: ReturnType<typeof readPairFromHash> }) {
  const [status, setStatus] = useState<Status>({ state: "idle" });
  const [relay, setRelay] = useState<PhoneRelay | null>(null);
  const [init, setInit] = useState<InitResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    if (!boot) return;
    if (startedRef.current) return;
    startedRef.current = true;
    const r = new PhoneRelay(boot, setStatus);
    setRelay(r);
    r.connect().catch((e) => setError(String(e)));
  }, [boot]);

  // Fetch (or refetch) the roster every time the relay returns to
  // `ready` without an init payload in hand. Covers initial load and
  // tab-reload-after-reconnect — in both cases the SPA is fresh but the
  // WS is now usable.
  useEffect(() => {
    if (!relay || status.state !== "ready" || init !== null) return;
    let cancelled = false;
    relay
      .request<InitResponse>({ action: "init-request" })
      .then((resp) => {
        if (!cancelled) setInit(resp);
      })
      .catch((e) => {
        // Don't surface as terminal — the next reconnect cycle will
        // retry. Only surface if status didn't already explain it.
        if (!cancelled && relay.status.state === "ready") {
          setError(String(e));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [relay, status.state, init]);

  // Resume hooks: when the user brings the tab back to the foreground
  // or network returns, ask the relay to skip backoff and reconnect now.
  useEffect(() => {
    if (!relay) return;
    const tryReconnect = () => relay.reconnect();
    const onVisibility = () => {
      if (!document.hidden) tryReconnect();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", tryReconnect);
    window.addEventListener("focus", tryReconnect);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", tryReconnect);
      window.removeEventListener("focus", tryReconnect);
    };
  }, [relay]);

  if (error) {
    const friendly = friendlyError(error);
    return (
      <Shell title={friendly ? friendly.title : "Error"}>
        <Card style={{ borderColor: "rgba(196,86,74,0.32)" }}>
          {friendly ? (
            <>
              <p style={{ fontWeight: 500 }}>{friendly.message}</p>
              <p style={{ marginTop: 8, color: "var(--muted)" }}>
                {friendly.fix}
              </p>
              <p style={{ marginTop: 12, fontSize: 11, color: "var(--muted)" }}>
                <span className="mono">{error}</span>
              </p>
            </>
          ) : (
            <p style={{ fontWeight: 500, color: "var(--danger)" }}>{error}</p>
          )}
        </Card>
      </Shell>
    );
  }
  if (!relay || status.state !== "ready" || !init) {
    return (
      <Shell title="Connecting">
        <Card>
          <p style={{ color: "var(--muted)" }}>
            {status.state === "connecting"
              ? "Connecting to the relay…"
              : status.state === "pairing"
                ? "Exchanging keys with the laptop…"
                : "Loading…"}
          </p>
        </Card>
      </Shell>
    );
  }
  return (
    <Flow
      relay={relay}
      students={init.students}
      goals={init.goals}
      // Clearing init re-triggers the ready-without-init effect above,
      // refetching the roster — students/goals added on the desktop
      // after pairing show up without re-scanning the QR.
      onRefresh={() => setInit(null)}
    />
  );
}

/**
 * Map relay-level failure reasons to teacher-readable guidance. The
 * raw reason stays visible as small print for support.
 */
function friendlyError(
  error: string,
): { title: string; message: string; fix: string } | null {
  if (error.includes("unknown-pair")) {
    return {
      title: "Session expired",
      message: "This phone's link to the laptop has expired.",
      fix: "On the laptop, open “Connect phone” and scan the fresh QR code to start a new session. Nothing you saved was lost.",
    };
  }
  if (error.includes("pair-code-taken") || error.includes("too-many-pairs")) {
    return {
      title: "Can't connect",
      message: "The laptop couldn't open a session for this phone.",
      fix: "On the laptop, open “Connect phone” to generate a new QR code, then scan it again.",
    };
  }
  return null;
}

type Step =
  | { name: "pick-student" }
  | { name: "pick-goal"; student: PhoneStudent }
  | { name: "run"; student: PhoneStudent; goal: PhoneGoal }
  | { name: "saved"; student: PhoneStudent; goal: PhoneGoal };

function Flow({
  relay,
  students,
  goals,
  onRefresh,
}: {
  relay: PhoneRelay;
  students: PhoneStudent[];
  goals: PhoneGoal[];
  onRefresh: () => void;
}) {
  const [step, setStep] = useState<Step>({ name: "pick-student" });

  if (step.name === "pick-student") {
    return (
      <Shell
        title="Pick a student"
        action={
          <button
            onClick={onRefresh}
            aria-label="Refresh roster"
            style={{
              border: "1px solid var(--hairline)",
              background: "#fff",
              borderRadius: 6,
              padding: "6px 10px",
              fontSize: 13,
              color: "var(--ink)",
            }}
          >
            ↻ Refresh
          </button>
        }
      >
        <List
          empty="No students on the laptop yet."
          items={students.map((s) => ({
            key: s.id,
            title: `${s.lastName}, ${s.firstName}`,
            subtitle: [s.grade ? `Grade ${s.grade}` : null, s.dateOfBirth]
              .filter(Boolean)
              .join(" · "),
            onClick: () => setStep({ name: "pick-goal", student: s }),
          }))}
        />
      </Shell>
    );
  }

  if (step.name === "pick-goal") {
    const studentGoals = goals.filter((g) => g.studentId === step.student.id);
    return (
      <Shell
        title={`${step.student.firstName} ${step.student.lastName}`}
        back={() => setStep({ name: "pick-student" })}
      >
        <p style={{ fontSize: 12, color: "var(--muted)", marginBottom: 12 }}>
          Pick a goal
        </p>
        <List
          empty="No active goals for this student. Create one on the desktop."
          items={studentGoals.map((g) => ({
            key: g.id,
            title: g.name,
            subtitle: `target ${formatCriterion(g.criterionType, g.criterionTarget)}`,
            onClick: () =>
              setStep({ name: "run", student: step.student, goal: g }),
          }))}
        />
      </Shell>
    );
  }

  if (step.name === "run") {
    return (
      <RunForm
        relay={relay}
        student={step.student}
        goal={step.goal}
        onBack={() => setStep({ name: "pick-goal", student: step.student })}
        onSaved={() =>
          setStep({ name: "saved", student: step.student, goal: step.goal })
        }
      />
    );
  }

  return (
    <Shell
      title="Saved"
      back={() => setStep({ name: "pick-goal", student: step.student })}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          padding: "32px 0",
        }}
      >
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: 28,
            background: "var(--accent)",
            color: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 28,
            marginBottom: 12,
          }}
        >
          ✓
        </div>
        <p style={{ fontWeight: 500 }}>Result saved</p>
        <p style={{ color: "var(--muted)", marginTop: 4, textAlign: "center" }}>
          {step.goal.name} for {step.student.firstName} {step.student.lastName}
        </p>
      </div>
      <PrimaryButton
        onClick={() =>
          setStep({ name: "run", student: step.student, goal: step.goal })
        }
      >
        Capture another
      </PrimaryButton>
      <SecondaryButton onClick={() => setStep({ name: "pick-student" })}>
        Back to roster
      </SecondaryButton>
    </Shell>
  );
}

function RunForm({
  relay,
  student,
  goal,
  onBack,
  onSaved,
}: {
  relay: PhoneRelay;
  student: PhoneStudent;
  goal: PhoneGoal;
  onBack: () => void;
  onSaved: () => void;
}) {
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // One result id per capture session, stable across retries: if the
  // ack is lost (8s timeout) and the teacher taps Save again, the
  // laptop sees the same id and won't double-save. RunForm remounts
  // for the next capture, minting a fresh id.
  const [resultId] = useState(() => crypto.randomUUID());

  async function submit() {
    setSubmitting(true);
    setErr(null);
    try {
      const ack = await relay.request<CreateResultAck>({
        action: "create-result",
        resultId,
        goalId: goal.id,
        values,
      });
      if (!ack.ok) throw new Error("laptop rejected");
      onSaved();
    } catch (e) {
      setErr(String(e));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Shell title={goal.name} back={onBack}>
      <p style={{ fontSize: 12, color: "var(--muted)", marginBottom: 12 }}>
        For {student.firstName} {student.lastName} · target{" "}
        {formatCriterion(goal.criterionType, goal.criterionTarget)}
      </p>
      {goal.items.length === 0 ? (
        <Card>
          <p style={{ color: "var(--muted)" }}>
            This template has no widgets yet.
          </p>
        </Card>
      ) : (
        <ul
          style={{
            listStyle: "none",
            padding: 0,
            margin: 0,
            display: "grid",
            gap: 16,
          }}
        >
          {goal.items.map((item) => {
            const w = getWidget(item.kind);
            if (!w) {
              return (
                <li
                  key={item.instanceId}
                  style={{
                    padding: 12,
                    borderRadius: 8,
                    border: "1px solid var(--hairline)",
                    background: "#fff",
                    color: "var(--muted)",
                    fontSize: 14,
                  }}
                >
                  Unknown widget: {item.kind}
                </li>
              );
            }
            return (
              <li
                key={item.instanceId}
                style={{
                  padding: 16,
                  borderRadius: 8,
                  border: "1px solid var(--hairline)",
                  background: "#fff",
                }}
              >
                <w.Run
                  config={item.config}
                  value={values[item.instanceId]}
                  onChange={(v: unknown) =>
                    setValues((prev) => ({ ...prev, [item.instanceId]: v }))
                  }
                />
              </li>
            );
          })}
        </ul>
      )}
      {err ? (
        <p style={{ color: "var(--danger)", fontSize: 14, marginTop: 12 }}>
          {err}
        </p>
      ) : null}
      <PrimaryButton
        type="button"
        onClick={submit}
        disabled={submitting || goal.items.length === 0}
      >
        {submitting ? "Saving…" : "Save result"}
      </PrimaryButton>
    </Shell>
  );
}

function formatCriterion(type: string, target: number): string {
  switch (type) {
    case "percent":
      return `${Math.round(target * 100)}%`;
    case "count":
      return String(target);
    case "minutes":
      return `${target} min`;
    case "rate":
      return `${target}/min`;
    case "steps_independent":
      return `${target} steps I`;
    default:
      return String(target);
  }
}

// ---------- atoms ----------

function List({
  items,
  empty,
}: {
  items: Array<{
    key: string;
    title: string;
    subtitle?: string;
    onClick: () => void;
  }>;
  empty: string;
}) {
  return (
    <ul
      style={{
        listStyle: "none",
        padding: 0,
        margin: 0,
        borderRadius: 8,
        border: "1px solid var(--hairline)",
        background: "#fff",
        overflow: "hidden",
      }}
    >
      {items.length === 0 ? (
        <li style={{ padding: 24, color: "var(--muted)" }}>{empty}</li>
      ) : (
        items.map((it, i) => (
          <li
            key={it.key}
            style={{
              borderTop: i === 0 ? undefined : "1px solid var(--hairline)",
            }}
          >
            <button
              onClick={it.onClick}
              style={{
                display: "flex",
                width: "100%",
                alignItems: "center",
                justifyContent: "space-between",
                background: "transparent",
                border: "none",
                padding: "12px 16px",
                textAlign: "left",
              }}
            >
              <span>
                <span style={{ display: "block", fontWeight: 500 }}>
                  {it.title}
                </span>
                {it.subtitle ? (
                  <span
                    style={{
                      display: "block",
                      fontSize: 12,
                      color: "var(--muted)",
                    }}
                  >
                    {it.subtitle}
                  </span>
                ) : null}
              </span>
              <span style={{ color: "var(--muted)" }}>›</span>
            </button>
          </li>
        ))
      )}
    </ul>
  );
}

function Shell({
  title,
  back,
  action,
  children,
}: {
  title: string;
  back?: () => void;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div style={{ minHeight: "100vh" }}>
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 10,
          display: "flex",
          alignItems: "center",
          gap: 8,
          height: 56,
          padding: "0 16px",
          background: "#fff",
          borderBottom: "1px solid var(--hairline)",
        }}
      >
        {back ? (
          <button
            onClick={back}
            aria-label="Back"
            style={{
              marginLeft: -8,
              width: 40,
              height: 40,
              border: "none",
              background: "transparent",
              fontSize: 20,
            }}
          >
            ‹
          </button>
        ) : (
          <span style={{ width: 8 }} />
        )}
        <h1
          style={{
            margin: 0,
            fontSize: 17,
            fontWeight: 600,
            flex: 1,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {title}
        </h1>
        {action ?? null}
      </header>
      <main style={{ padding: "16px" }}>{children}</main>
    </div>
  );
}

function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: React.CSSProperties;
}) {
  return (
    <div
      style={{
        borderRadius: 8,
        border: "1px solid var(--hairline)",
        background: "#fff",
        padding: "16px 20px",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

function PrimaryButton(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      style={{
        display: "block",
        width: "100%",
        background: "var(--accent)",
        color: "#fff",
        border: "none",
        borderRadius: 6,
        padding: "12px 16px",
        fontSize: 16,
        fontWeight: 500,
        marginTop: 16,
        opacity: props.disabled ? 0.6 : 1,
      }}
    />
  );
}

function SecondaryButton(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      style={{
        display: "block",
        width: "100%",
        background: "#fff",
        color: "var(--ink)",
        border: "1px solid var(--hairline)",
        borderRadius: 6,
        padding: "12px 16px",
        fontSize: 16,
        marginTop: 8,
      }}
    />
  );
}
