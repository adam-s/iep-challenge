"use client";

// Free-text setting input with a Texas-flavored datalist. Texas does not
// publish a controlled vocabulary for "setting" or "activity/routine" — every
// Texas data-collection form uses a free-text Setting/Activity column. The
// datalist below is a TYPING AID seeded from the Texas Behavior TA's
// informal lists; it does not constrain entry.

const TEXAS_SETTING_SUGGESTIONS = [
  "Classroom (general ed)",
  "Resource room",
  "Therapy room",
  "Cafeteria",
  "Hallway",
  "Playground",
  "Gym",
  "Bus area",
  "Specials (art / music / PE)",
  "Library",
  "Small group instruction",
  "Independent work",
  "Large group instruction",
  "Transitions",
  "Arrival",
  "Dismissal",
];

export function SettingInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Setting / activity (optional)
      </div>
      <input
        type="text"
        list="setting-suggestions"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="e.g., Math (general ed)"
        className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
      />
      <datalist id="setting-suggestions">
        {TEXAS_SETTING_SUGGESTIONS.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
    </label>
  );
}
