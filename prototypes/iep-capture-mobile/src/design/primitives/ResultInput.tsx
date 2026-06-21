import { useEffect, useRef, useState } from "react";
import * as Haptics from "expo-haptics";
import { Pressable, View } from "react-native";
import { useTheme } from "../theme";
import { Text } from "./Text";
import { Chip } from "./Chip";
import type { MeasurementResult } from "../../lib/types";

// Polymorphic result widget. The branch is selected by `value.kind` and the
// widget mutates a copy of the result on each interaction. Each branch is
// designed to live in the largest visual block on the capture screen and
// to be hit-cleanly with a thumb.

export function ResultInput({
  value,
  onChange,
  criterionValue,
}: {
  value: MeasurementResult;
  onChange: (r: MeasurementResult) => void;
  criterionValue?: number | null;
}) {
  switch (value.kind) {
    case "trial":
      return <TrialInput value={value} onChange={onChange} />;
    case "percent":
      return <TrialInput value={value} onChange={onChange} percent />;
    case "frequency":
      return <FrequencyInput value={value} onChange={onChange} />;
    case "duration":
      return (
        <DurationInput
          value={value}
          onChange={onChange}
          criterionSeconds={criterionValue ?? null}
        />
      );
    case "rate":
      return <RateInput value={value} onChange={onChange} />;
    case "rubric":
      return <RubricInput value={value} onChange={onChange} />;
    case "interval":
      return <IntervalInput value={value} onChange={onChange} />;
  }
}

// ----- Trial / Percent ------------------------------------------------------

function TrialInput({
  value,
  onChange,
  percent = false,
}: {
  value: Extract<MeasurementResult, { kind: "trial" | "percent" }>;
  onChange: (r: MeasurementResult) => void;
  percent?: boolean;
}) {
  const { colors, space } = useTheme();
  const pct = value.trialsTotal === 0
    ? 0
    : Math.round((value.trialsCorrect / value.trialsTotal) * 100);

  const tap = (correct: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onChange({
      ...value,
      trialsCorrect: correct ? value.trialsCorrect + 1 : value.trialsCorrect,
      trialsTotal: value.trialsTotal + 1,
    });
  };
  const undo = () => {
    if (value.trialsTotal === 0) return;
    Haptics.selectionAsync();
    onChange({
      ...value,
      trialsCorrect: Math.max(0, value.trialsCorrect - 1),
      trialsTotal: value.trialsTotal - 1,
    });
  };

  return (
    <View style={{ gap: space.lg }}>
      <View style={{ alignItems: "center", gap: space.xs }}>
        <Text variant="numberLg" color={colors.text}>
          {value.trialsCorrect}/{value.trialsTotal}
        </Text>
        {percent ? (
          <Text variant="caption" color={colors.textMuted}>
            {pct}% correct
          </Text>
        ) : null}
      </View>
      <View style={{ flexDirection: "row", gap: space.md }}>
        <BigKey label="−" tone="danger" onPress={() => tap(false)} flex />
        <BigKey label="+" tone="success" onPress={() => tap(true)} flex />
      </View>
      <Pressable onPress={undo} style={{ alignSelf: "center", padding: space.sm }}>
        <Text variant="caption" color={colors.textMuted}>
          Undo last
        </Text>
      </Pressable>
    </View>
  );
}

// ----- Frequency -----------------------------------------------------------

function FrequencyInput({
  value,
  onChange,
}: {
  value: Extract<MeasurementResult, { kind: "frequency" }>;
  onChange: (r: MeasurementResult) => void;
}) {
  const { colors, space } = useTheme();
  const inc = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onChange({ ...value, count: value.count + 1 });
  };
  const dec = () => {
    if (value.count === 0) return;
    Haptics.selectionAsync();
    onChange({ ...value, count: value.count - 1 });
  };
  return (
    <View style={{ gap: space.lg }}>
      <View style={{ alignItems: "center" }}>
        <Text variant="numberLg" color={colors.text}>
          {value.count}
        </Text>
        <Text variant="caption" color={colors.textMuted}>
          events
        </Text>
      </View>
      <View style={{ flexDirection: "row", gap: space.md }}>
        <BigKey label="−" onPress={dec} flex />
        <BigKey label="+" tone="success" onPress={inc} flex />
      </View>
    </View>
  );
}

// ----- Duration ------------------------------------------------------------

function DurationInput({
  value,
  onChange,
  criterionSeconds,
}: {
  value: Extract<MeasurementResult, { kind: "duration" }>;
  onChange: (r: MeasurementResult) => void;
  criterionSeconds: number | null;
}) {
  const { colors, space, radius } = useTheme();
  const [running, setRunning] = useState(false);
  const startedAt = useRef<number | null>(null);
  const baseSeconds = useRef(value.seconds);
  const [, force] = useState(0);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => force((n) => n + 1), 250);
    return () => clearInterval(id);
  }, [running]);

  const elapsed = (() => {
    if (!running || startedAt.current == null) return value.seconds;
    return baseSeconds.current + Math.floor((Date.now() - startedAt.current) / 1000);
  })();

  const fillPct = criterionSeconds && criterionSeconds > 0
    ? Math.min(1, elapsed / criterionSeconds)
    : 0;

  const toggle = () => {
    if (running) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      const dur = baseSeconds.current + Math.floor(
        (Date.now() - (startedAt.current ?? Date.now())) / 1000,
      );
      onChange({ ...value, seconds: dur });
      baseSeconds.current = dur;
      startedAt.current = null;
      setRunning(false);
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      startedAt.current = Date.now();
      setRunning(true);
    }
  };

  const reset = () => {
    Haptics.selectionAsync();
    baseSeconds.current = 0;
    startedAt.current = null;
    setRunning(false);
    onChange({ ...value, seconds: 0 });
  };

  const mm = Math.floor(elapsed / 60).toString().padStart(2, "0");
  const ss = (elapsed % 60).toString().padStart(2, "0");

  return (
    <View style={{ gap: space.lg }}>
      <View style={{ alignItems: "center" }}>
        <Text variant="numberLg" color={colors.text}>
          {mm}:{ss}
        </Text>
        {criterionSeconds ? (
          <Text variant="caption" color={colors.textMuted}>
            target {criterionSeconds}s
          </Text>
        ) : null}
      </View>
      {criterionSeconds ? (
        <View
          style={{
            height: 8,
            borderRadius: radius.pill,
            backgroundColor: colors.trackOff,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              width: `${fillPct * 100}%`,
              height: "100%",
              backgroundColor: colors.trackOn,
            }}
          />
        </View>
      ) : null}
      <BigKey
        label={running ? "Stop" : elapsed > 0 ? "Resume" : "Start"}
        tone={running ? "danger" : "success"}
        onPress={toggle}
      />
      {elapsed > 0 ? (
        <Pressable onPress={reset} style={{ alignSelf: "center", padding: space.sm }}>
          <Text variant="caption" color={colors.textMuted}>
            Reset
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// ----- Rate ----------------------------------------------------------------

function RateInput({
  value,
  onChange,
}: {
  value: Extract<MeasurementResult, { kind: "rate" }>;
  onChange: (r: MeasurementResult) => void;
}) {
  const { colors, space } = useTheme();
  const rate = (value.count / value.minutes).toFixed(2);
  return (
    <View style={{ gap: space.lg }}>
      <View style={{ alignItems: "center" }}>
        <Text variant="numberLg" color={colors.text}>
          {rate}
        </Text>
        <Text variant="caption" color={colors.textMuted}>
          per minute
        </Text>
      </View>
      <Stepper
        label="Count"
        value={value.count}
        onChange={(n) => onChange({ ...value, count: Math.max(0, n) })}
      />
      <Stepper
        label="Minutes"
        value={value.minutes}
        onChange={(n) => onChange({ ...value, minutes: Math.max(1, n) })}
      />
    </View>
  );
}

// ----- Rubric --------------------------------------------------------------

function RubricInput({
  value,
  onChange,
}: {
  value: Extract<MeasurementResult, { kind: "rubric" }>;
  onChange: (r: MeasurementResult) => void;
}) {
  const { space } = useTheme();
  const max = value.max ?? 5;
  const levels = Array.from({ length: max }, (_, i) => i + 1);
  return (
    <View style={{ gap: space.lg, alignItems: "center" }}>
      <View style={{ flexDirection: "row", gap: space.sm }}>
        {levels.map((n) => (
          <Chip
            key={n}
            label={String(n)}
            selected={value.level === n}
            onPress={() => {
              Haptics.selectionAsync();
              onChange({ ...value, level: n });
            }}
            size="md"
          />
        ))}
      </View>
    </View>
  );
}

// ----- Interval ------------------------------------------------------------

function IntervalInput({
  value,
  onChange,
}: {
  value: Extract<MeasurementResult, { kind: "interval" }>;
  onChange: (r: MeasurementResult) => void;
}) {
  const { colors, space, radius } = useTheme();
  const cells = Array.from({ length: value.total }, (_, i) => i);
  // Local "observed" set from the total count + observed count is awkward —
  // we instead let the user tap toggle on each cell and recompute observed.
  const [observedSet, setObservedSet] = useState<Set<number>>(new Set());

  useEffect(() => {
    onChange({ ...value, observed: observedSet.size });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [observedSet]);

  const toggle = (i: number) => {
    Haptics.selectionAsync();
    setObservedSet((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  const methods: Array<typeof value.method> = ["MTS", "WI", "PI"];

  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: "row", gap: space.sm, justifyContent: "center" }}>
        {methods.map((m) => (
          <Chip
            key={m}
            label={m}
            selected={value.method === m}
            onPress={() => onChange({ ...value, method: m })}
          />
        ))}
      </View>
      <Text variant="caption" color={colors.textMuted} align="center">
        {observedSet.size}/{value.total} intervals
      </Text>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: space.sm,
          justifyContent: "center",
        }}
      >
        {cells.map((i) => {
          const on = observedSet.has(i);
          return (
            <Pressable
              key={i}
              onPress={() => toggle(i)}
              style={{
                width: 44,
                height: 44,
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: on ? colors.trackOn : colors.border,
                backgroundColor: on ? colors.trackOn : colors.bgElevated,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text variant="bodyStrong" color={on ? "#FFFFFF" : colors.textMuted}>
                {i + 1}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// ----- Building blocks -----------------------------------------------------

function BigKey({
  label,
  onPress,
  tone = "neutral",
  flex = false,
}: {
  label: string;
  onPress: () => void;
  tone?: "neutral" | "success" | "danger";
  flex?: boolean;
}) {
  const { colors, radius } = useTheme();
  const bg =
    tone === "success" ? colors.trackOn : tone === "danger" ? colors.danger : colors.primary;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        height: 96,
        flex: flex ? 1 : undefined,
        alignSelf: flex ? undefined : "stretch",
        borderRadius: radius.lg,
        backgroundColor: bg,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Text variant="display" color="#FFFFFF">
        {label}
      </Text>
    </Pressable>
  );
}

function Stepper({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  const { colors, space, radius } = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: space.md,
        padding: space.md,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.bgElevated,
      }}
    >
      <Text variant="bodyStrong" style={{ flex: 1 }}>
        {label}
      </Text>
      <Pressable
        onPress={() => {
          Haptics.selectionAsync();
          onChange(value - 1);
        }}
        style={{
          width: 36,
          height: 36,
          borderRadius: radius.md,
          backgroundColor: colors.bg,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text variant="heading">−</Text>
      </Pressable>
      <Text variant="number" style={{ minWidth: 32, textAlign: "center" }}>
        {value}
      </Text>
      <Pressable
        onPress={() => {
          Haptics.selectionAsync();
          onChange(value + 1);
        }}
        style={{
          width: 36,
          height: 36,
          borderRadius: radius.md,
          backgroundColor: colors.bg,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text variant="heading">+</Text>
      </Pressable>
    </View>
  );
}
