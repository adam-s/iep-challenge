import { GalleryFrame, Specimen } from "@/components/gallery/gallery-frame";
import { Search } from "lucide-react";

export default function InputsGallery() {
  return (
    <GalleryFrame
      eyebrow="Gallery · Inputs"
      title="Fields, in every shape we need."
      description="One border style, one focus ring. Helper text supplies the why; placeholders never substitute for labels."
    >
      <Specimen label="Text" hint="Default single-line input.">
        <Input defaultValue="Alex Rivera" />
      </Specimen>
      <Specimen label="Email · with icon">
        <div className="relative w-full max-w-sm">
          <Search
            size={14}
            strokeWidth={1.75}
            className="absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: "var(--shell-muted)" }}
          />
          <input
            type="email"
            placeholder="parent@example.org"
            className="block w-full rounded-md border bg-white py-2 pl-9 pr-3 text-sm outline-none"
            style={{ borderColor: "var(--shell-hairline)" }}
          />
        </div>
      </Specimen>
      <Specimen label="Textarea">
        <textarea
          rows={3}
          defaultValue="Wireframes and high-fidelity mockups for the onboarding flow."
          className="block w-full rounded-md border bg-white px-3 py-2 text-sm outline-none"
          style={{ borderColor: "var(--shell-hairline)" }}
        />
      </Specimen>
      <Specimen label="Select">
        <select
          className="block w-full max-w-xs rounded-md border bg-white px-3 py-2 text-sm outline-none"
          style={{ borderColor: "var(--shell-hairline)" }}
          defaultValue="reevaluation"
        >
          <option>Initial</option>
          <option value="reevaluation">Re-evaluation</option>
          <option>Added area only</option>
        </select>
      </Specimen>
      <Specimen label="Date">
        <input
          type="date"
          defaultValue="2026-05-14"
          className="block rounded-md border bg-white px-3 py-2 text-sm outline-none"
          style={{ borderColor: "var(--shell-hairline)" }}
        />
      </Specimen>
      <Specimen label="Checkbox">
        <div className="space-y-2 text-sm">
          {["Academic skills", "Speech and language", "Social-emotional"].map((label, i) => (
            <label key={label} className="flex items-center gap-2">
              <input type="checkbox" defaultChecked={i === 0} />
              {label}
            </label>
          ))}
        </div>
      </Specimen>
      <Specimen label="Radio">
        <div className="space-y-2 text-sm">
          {["In person", "By phone", "Reschedule"].map((label, i) => (
            <label key={label} className="flex items-center gap-2">
              <input type="radio" name="attend-spec" defaultChecked={i === 0} />
              {label}
            </label>
          ))}
        </div>
      </Specimen>
      <Specimen label="Switch (CSS-only)">
        <Toggle on label="Weekly digest" />
        <div className="mt-2" />
        <Toggle label="Sound on new messages" />
      </Specimen>
      <Specimen label="OTP" hint="Each digit its own caret.">
        <div className="flex gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <input
              key={i}
              maxLength={1}
              className="h-10 w-10 rounded-md border bg-white text-center font-mono text-base outline-none"
              style={{ borderColor: "var(--shell-hairline)" }}
              defaultValue={["3", "9", "2", "", "", ""][i]}
            />
          ))}
        </div>
      </Specimen>
      <Specimen label="File upload">
        <div
          className="rounded-lg border border-dashed p-6 text-center"
          style={{ borderColor: "var(--shell-hairline)", background: "#fafafc" }}
        >
          <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
            Drop a file, or click to choose
          </div>
          <div className="mt-1 text-xs" style={{ color: "var(--shell-muted)" }}>
            PDF · DOC · max 10 MB
          </div>
        </div>
      </Specimen>
      <Specimen label="With validation" hint="Single line, calm.">
        <div className="max-w-sm">
          <input
            defaultValue="not-an-email"
            className="block w-full rounded-md border bg-white px-3 py-2 text-sm outline-none"
            style={{ borderColor: "#c4564a" }}
          />
          <div className="mt-1 text-xs" style={{ color: "#a4423a" }}>
            Needs a school email — try first.last@district.k12
          </div>
        </div>
      </Specimen>
    </GalleryFrame>
  );
}

function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className="block w-full max-w-sm rounded-md border bg-white px-3 py-2 text-sm outline-none"
      style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
    />
  );
}

function Toggle({ on, label }: { on?: boolean; label: string }) {
  return (
    <label className="flex items-center gap-3">
      <span
        className="inline-flex h-5 w-9 items-center rounded-full p-0.5"
        style={{ background: on ? "var(--shell-accent)" : "#e7e7ec" }}
      >
        <span
          className="block h-4 w-4 rounded-full bg-white"
          style={{ transform: on ? "translateX(16px)" : "translateX(0)" }}
        />
      </span>
      <span className="text-sm" style={{ color: "var(--shell-ink)" }}>
        {label}
      </span>
    </label>
  );
}
