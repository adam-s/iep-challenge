import * as Haptics from "expo-haptics";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useEffect, useMemo, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Chip, Text } from "../../design/primitives";
import { useTheme } from "../../design/theme";
import type { IntervalCell, IntervalMethod, IntervalRecording, MeasurementResult } from "../../lib/types";

// Texas interval recording — full-screen modal with timer, 10-cell grid,
// haptic at each interval boundary, screen-keep-awake, and a "skip" affordance.
//
// Timer math: a single observation runs for `observationLengthMin` minutes;
// each interval = observationLengthMin * 60 / intervalCount seconds. The
// active cell pulses; haptic fires when the boundary advances. Teachers tap
// the active cell (or any cell) to mark observed (+) / not observed (−).
//
// Returns: a fully-formed IntervalRecording (per-cell record) AND the
// aggregate MeasurementResult (kind: "interval", observed, total, method)
// for the save payload.

const METHODS: IntervalMethod[] = ["MTS", "WI", "PI"];
const METHOD_LABEL: Record<IntervalMethod, string> = {
  MTS: "MTS · momentary",
  WI: "WI · whole interval",
  PI: "PI · partial interval",
};

const DEFAULT_INTERVAL_COUNT = 10;
const DEFAULT_OBSERVATION_LEN_MIN = 5;

function emptyCells(count: number): IntervalCell[] {
  return Array.from({ length: count }, (_, i) => ({ index: i + 1, observed: false }));
}

function aggregate(
  cells: IntervalCell[],
  method: IntervalMethod,
): { result: MeasurementResult; recording: IntervalRecording; observationLengthMin: number } {
  const observed = cells.reduce((n, c) => n + (c.observed ? 1 : 0), 0);
  const total = cells.length;
  return {
    result: { kind: "interval", method, observed, total },
    recording: {
      method,
      intervalCount: total,
      observationLengthMin: DEFAULT_OBSERVATION_LEN_MIN,
      cells,
    },
    observationLengthMin: DEFAULT_OBSERVATION_LEN_MIN,
  };
}

export function IntervalRecorderModal({
  visible,
  initialMethod = "PI",
  initial,
  onSave,
  onCancel,
}: {
  visible: boolean;
  initialMethod?: IntervalMethod;
  initial: IntervalRecording | null;
  onSave: (result: MeasurementResult, recording: IntervalRecording) => void;
  onCancel: () => void;
}) {
  const { colors, space, radius } = useTheme();
  const [method, setMethod] = useState<IntervalMethod>(initial?.method ?? initialMethod);
  const [cells, setCells] = useState<IntervalCell[]>(
    initial?.cells ?? emptyCells(DEFAULT_INTERVAL_COUNT),
  );
  const [running, setRunning] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0); // 0..n-1
  const [secondsElapsed, setSecondsElapsed] = useState(0);

  const intervalSec = useMemo(
    () => Math.max(5, Math.floor((DEFAULT_OBSERVATION_LEN_MIN * 60) / cells.length)),
    [cells.length],
  );
  const totalSec = intervalSec * cells.length;

  // Reset every time the modal opens.
  useEffect(() => {
    if (!visible) return;
    setMethod(initial?.method ?? initialMethod);
    setCells(initial?.cells ?? emptyCells(DEFAULT_INTERVAL_COUNT));
    setRunning(false);
    setActiveIndex(0);
    setSecondsElapsed(0);
  }, [visible, initial, initialMethod]);

  // Keep the screen awake while the modal is visible — losing the screen
  // mid-session loses observations.
  useEffect(() => {
    if (!visible) return;
    void activateKeepAwakeAsync("interval-recorder");
    return () => {
      deactivateKeepAwake("interval-recorder");
    };
  }, [visible]);

  // Tick + interval-boundary handling.
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (!running) {
      if (tickRef.current) clearInterval(tickRef.current);
      tickRef.current = null;
      return;
    }
    tickRef.current = setInterval(() => {
      setSecondsElapsed((s) => s + 1);
    }, 1000);
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
      tickRef.current = null;
    };
  }, [running]);

  useEffect(() => {
    const newIdx = Math.min(cells.length - 1, Math.floor(secondsElapsed / intervalSec));
    if (newIdx !== activeIndex) {
      setActiveIndex(newIdx);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    if (secondsElapsed >= totalSec && running) {
      setRunning(false);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [secondsElapsed, intervalSec, activeIndex, cells.length, totalSec, running]);

  const toggleCell = (i: number) => {
    setCells((prev) =>
      prev.map((c, idx) => (idx === i ? { ...c, observed: !c.observed } : c)),
    );
    void Haptics.selectionAsync();
  };

  const skipInterval = () => {
    if (!running) return;
    setSecondsElapsed((s) => Math.min(totalSec, (Math.floor(s / intervalSec) + 1) * intervalSec));
  };

  const onSavePress = () => {
    const { result, recording } = aggregate(cells, method);
    onSave(result, recording);
  };

  const observed = cells.reduce((n, c) => n + (c.observed ? 1 : 0), 0);
  const remainingSec = Math.max(0, totalSec - secondsElapsed);
  const mm = Math.floor(remainingSec / 60).toString().padStart(2, "0");
  const ss = (remainingSec % 60).toString().padStart(2, "0");

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onCancel}
    >
      <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.bg }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: space.lg,
            paddingVertical: space.md,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
          }}
        >
          <Pressable onPress={onCancel}>
            <Text variant="bodyStrong" color={colors.textMuted}>
              Cancel
            </Text>
          </Pressable>
          <Text variant="title">Interval recording</Text>
          <View style={{ width: 60 }} />
        </View>

        <ScrollView
          contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxxl }}
        >
          <View style={{ gap: space.sm }}>
            <Text
              variant="label"
              color={colors.textMuted}
              style={{ textTransform: "uppercase" }}
            >
              Method
            </Text>
            <View style={{ flexDirection: "row", gap: space.sm, flexWrap: "wrap" }}>
              {METHODS.map((m) => (
                <Chip
                  key={m}
                  label={METHOD_LABEL[m]}
                  selected={method === m}
                  onPress={() => setMethod(m)}
                />
              ))}
            </View>
          </View>

          <View
            style={{
              backgroundColor: colors.bgMuted,
              borderRadius: radius.lg,
              padding: space.lg,
              alignItems: "center",
              gap: space.sm,
            }}
          >
            <Text
              variant="label"
              color={colors.textMuted}
              style={{ textTransform: "uppercase" }}
            >
              Time remaining
            </Text>
            <Text variant="numberLg" testID="interval.timer">
              {mm}:{ss}
            </Text>
            <Text variant="caption" color={colors.textMuted}>
              {cells.length} intervals · {intervalSec}s each · {DEFAULT_OBSERVATION_LEN_MIN}m total
            </Text>
            <View style={{ flexDirection: "row", gap: space.sm, marginTop: space.sm }}>
              <Button
                label={running ? "Pause" : secondsElapsed > 0 ? "Resume" : "Start"}
                size="md"
                onPress={() => setRunning((v) => !v)}
                haptic="impact"
              />
              <Button
                label="Skip"
                variant="ghost"
                size="md"
                onPress={skipInterval}
                disabled={!running}
                haptic="selection"
                testID="interval.skip"
              />
            </View>
          </View>

          <View style={{ gap: space.sm }}>
            <View
              style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}
            >
              <Text
                variant="label"
                color={colors.textMuted}
                style={{ textTransform: "uppercase" }}
              >
                Cells
              </Text>
              <Text variant="caption" color={colors.textMuted}>
                {observed}/{cells.length} observed
              </Text>
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
              {cells.map((c, i) => {
                const isActive = running && i === activeIndex;
                return (
                  <Pressable
                    key={c.index}
                    onPress={() => toggleCell(i)}
                    testID={`interval.cell.${c.index}`}
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: radius.md,
                      borderWidth: isActive ? 2 : 1,
                      borderColor: isActive ? colors.accent : colors.border,
                      backgroundColor: c.observed ? colors.success : colors.bgElevated,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text
                      variant="bodyStrong"
                      color={c.observed ? "#FFFFFF" : colors.text}
                    >
                      {c.observed ? "+" : "−"}
                    </Text>
                    <Text variant="micro" color={c.observed ? "#FFFFFF" : colors.textMuted}>
                      {c.index}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </ScrollView>

        <View
          style={{
            padding: space.lg,
            borderTopWidth: 1,
            borderTopColor: colors.border,
            backgroundColor: colors.bg,
          }}
        >
          <Button
            label="Save observation"
            size="lg"
            fullWidth
            haptic="impact"
            onPress={onSavePress}
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
}
