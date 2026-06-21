/**
 * The hello page — the exemplar surface. Plain markup (no design system yet),
 * but it crosses every seam:
 *   - useIdentity() → the active persona (reactive: re-renders on switch);
 *   - useApi(helloApiRef) → the typed tRPC client (stamps the persona header);
 *   - React Query useQuery/useMutation → reactive server-state + invalidation;
 *   - evaluate(helloGreetPolicy, …) → the AFFORDANCE (same policy the server
 *     enforces — isomorphic): the button is disabled for personas that can't
 *     greet, and the server still 403s if bypassed;
 *   - status.state → the greeter state machine; status.hits → Drizzle.
 */
import { useState, type ReactNode } from "react";
import { useHello } from "./useHello.js";
import { NoticesPanel } from "./NoticesPanel.js";

export function HelloPage(props: { readonly cards?: ReadonlyArray<ReactNode> }) {
  // All data-access wiring lives in the plugin's hook (the downstream pattern);
  // the page stays declarative.
  const { principal, banner, status, greet, reset, canGreet } = useHello();
  const [note, setNote] = useState("Hello there");
  const state = status.data?.state;

  return (
    <section style={{ maxWidth: 640, display: "grid", gap: 12 }}>
      <p style={{ textTransform: "uppercase", letterSpacing: "0.08em", fontSize: 11, color: "#8a8a8a" }}>
        Plugin · hello — every seam in one page
      </p>
      {banner !== undefined ? (
        <p data-testid="hello-banner" style={{ margin: 0, fontWeight: 600, color: "#2c5d63" }}>
          {banner}
        </p>
      ) : null}
      <h1>Hello, {principal.id}</h1>
      <p>
        Persona <strong>{principal.kind}</strong> · identity → tRPC <code>ctx.principal</code> →
        policy → state machine → audit → Drizzle.
      </p>

      {status.isPending ? (
        <p>Loading status…</p>
      ) : status.isError ? (
        <p>Could not reach the backend: {(status.error as Error).message}</p>
      ) : status.data ? (
        <div data-testid="hello-status" style={{ border: "1px solid #e8e8e8", borderRadius: 8, padding: 16 }}>
          <p>
            machine state: <strong>{status.data.state}</strong> · greeted{" "}
            <strong>{status.data.hits}</strong> time(s)
          </p>
          <p>{status.data.greeting}</p>
        </div>
      ) : null}

      <div style={{ display: "grid", gap: 8 }}>
        <input
          aria-label="note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          style={{ padding: 8, border: "1px solid #e8e8e8", borderRadius: 6 }}
        />
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            onClick={() => greet.mutate(note)}
            disabled={!canGreet || state !== "idle" || greet.isPending}
          >
            Greet
          </button>
          <button type="button" onClick={() => reset.mutate()} disabled={state !== "greeted" || reset.isPending}>
            Reset
          </button>
        </div>
        {!canGreet ? (
          <p data-testid="affordance-deny" style={{ color: "#7a3128" }}>
            Greeting is staff-only — you are “{principal.kind}”. (The server enforces this too.)
          </p>
        ) : null}
        {greet.isError ? <p style={{ color: "#7a3128" }}>greet failed: {(greet.error as Error).message}</p> : null}
      </div>

      <NoticesPanel />

      {props.cards !== undefined && props.cards.length > 0 ? (
        <div data-testid="hello-cards" style={{ display: "grid", gap: 8, marginTop: 8 }}>
          {props.cards.map((card, i) => (
            <div key={i}>{card}</div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
