/**
 * The shared notice board UI — the cross-role + realtime surface. Staff see a
 * post box; family/parent see a read-only notice that they can only read. The
 * list updates live: when staff posts (here or in another tab/persona), the
 * realtime subscription in useNotices refetches it. Plain markup (no design
 * system yet) — the structure is what matters for the exemplar.
 */
import { useState } from "react";
import { useNotices } from "./useNotices.js";

export function NoticesPanel() {
  const { notices, post, canPost } = useNotices();
  const [text, setText] = useState("");

  return (
    <section data-testid="notices" style={{ display: "grid", gap: 8, marginTop: 8 }}>
      <p style={{ textTransform: "uppercase", letterSpacing: "0.08em", fontSize: 11, color: "#8a8a8a" }}>
        Shared notice board — staff post; everyone (incl. family) sees it live
      </p>

      {canPost ? (
        <div style={{ display: "flex", gap: 8 }}>
          <input
            aria-label="notice"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Post a notice…"
            style={{ flex: 1, padding: 8, border: "1px solid #e8e8e8", borderRadius: 6 }}
          />
          <button
            type="button"
            disabled={text.trim() === "" || post.isPending}
            onClick={() => {
              post.mutate(text);
              setText("");
            }}
          >
            Post
          </button>
        </div>
      ) : (
        <p data-testid="notices-readonly" style={{ color: "#7a3128" }}>
          Notices are staff-only to post — you can read them. (The server enforces this too.)
        </p>
      )}

      {post.isError ? (
        <p style={{ color: "#7a3128" }}>post failed: {(post.error as Error).message}</p>
      ) : null}

      <ul data-testid="notice-list" style={{ margin: 0, paddingLeft: 18 }}>
        {(notices.data ?? []).map((n) => (
          <li key={n.id} data-testid="notice">
            <strong>{n.authorId}</strong>: {n.text}
          </li>
        ))}
      </ul>
      {notices.data?.length === 0 ? <p style={{ color: "#8a8a8a" }}>No notices yet.</p> : null}
    </section>
  );
}
