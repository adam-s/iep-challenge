import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSaveInteraction, useStudentGoals } from "../api/endpoints";
import {
  BottomSheet,
  Button,
  Card,
  Chip,
  GoalSwitcher,
  InspectorPill,
  PromptRow,
  ResultInput,
  Text,
  Toast,
  type BottomSheetHandle,
} from "../design/primitives";
import { useTheme } from "../design/theme";
import {
  defaultResultFor,
  isResultEmpty,
  measurementLabel,
  promptLevelLabel,
} from "../lib/measurement";
import {
  INTERVAL_METHOD_DEFINITIONS,
  MEASUREMENT_TYPE_DEFINITIONS,
  PROMPT_LEVEL_DEFINITIONS,
  type Definition,
} from "../lib/definitions";
import type {
  Goal,
  IntervalRecording,
  MeasurementResult,
} from "../lib/types";
import type { RootStackParamList } from "../navigation/types";
import { AbcModal } from "./capture/AbcModal";
import {
  INITIAL_CAPTURE_STATE,
  captureReducer,
  type CaptureState,
} from "./capture/capture-reducer";
import { IntervalRecorderModal } from "./capture/IntervalRecorderModal";

type Props = NativeStackScreenProps<RootStackParamList, "Capture">;

export function CaptureScreen({ navigation, route }: Props) {
  const { studentId, goalId: initialGoalId } = route.params;
  const { space, colors } = useTheme();

  // The active goal can change without leaving the screen via GoalSwitcher.
  const [goalId, setGoalId] = useState(initialGoalId);
  const goalsQ = useStudentGoals(studentId);
  const goals = goalsQ.data ?? [];
  const goal = goals.find((g) => g.id === goalId);

  const [state, dispatch] = useReducer(captureReducer, INITIAL_CAPTURE_STATE);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showAbc, setShowAbc] = useState(false);
  const [showInterval, setShowInterval] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const initialResult = useMemo(
    () => (goal ? defaultResultFor(goal.measurementType) : null),
    [goal],
  );
  const effective = state.result ?? initialResult;

  // Switching goal resets the result + ABC + interval grid.
  const switchGoal = (nextId: string) => {
    if (nextId === goalId) return;
    setGoalId(nextId);
    dispatch({ type: "switch_goal" });
  };

  const save = useSaveInteraction();

  if (goalsQ.isLoading || !goal || !effective) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={colors.text} />
      </View>
    );
  }

  const isBehaviorGoal = goal.domain === "behavior";
  const isIntervalGoal = goal.measurementType === "interval";
  const canSave = !isResultEmpty(effective);
  const summary = buildSummary(effective, state.promptLevel, state.setting);

  const performSave = (opts: { silent?: boolean } = {}) => {
    if (!canSave) return;
    const metadata = composeMetadata(state.intervalRecording, isBehaviorGoal, state);
    save.mutate(
      {
        studentId,
        goalId,
        promptLevel: state.promptLevel,
        result: effective,
        setting: state.setting.trim() || undefined,
        groupSize: Number(state.groupSize) > 0 ? Number(state.groupSize) : undefined,
        notes: state.notes.trim() || undefined,
        metadata,
      },
      {
        onSuccess: () => {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          dispatch({ type: "reset_after_save" });
          if (!opts.silent) {
            setToastMessage(`Logged ${summary} · ${formatTime(new Date())}`);
          }
          scrollRef.current?.scrollTo({ y: 0, animated: true });
        },
        onError: (err) => {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          setToastMessage(`Save failed: ${(err as Error).message}`);
        },
      },
    );
  };

  // Reference bottom sheets — opened by the `?` icons next to controls.
  const promptRefSheet = useRef<BottomSheetHandle>(null);
  const measurementRefSheet = useRef<BottomSheetHandle>(null);
  const intervalRefSheet = useRef<BottomSheetHandle>(null);

  return (
    <SafeAreaView edges={["bottom"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          ref={scrollRef}
          testID="capture.screen"
          contentContainerStyle={{
            paddingBottom: space.xxxl,
            gap: space.md,
          }}
          keyboardShouldPersistTaps="handled"
          stickyHeaderIndices={[0]}
        >
          {/* Sticky goal header */}
          <StickyGoalHeader
            goal={goal}
            expanded={state.statementExpanded}
            onToggle={() => dispatch({ type: "toggle_statement" })}
            onAskMeasurement={() => measurementRefSheet.current?.open()}
          />

          {/* Goal switcher (chip strip) — only if there's something to switch to */}
          {goals.length > 1 ? (
            <GoalSwitcher
              goals={goals}
              selectedId={goalId}
              onSelect={switchGoal}
              testID="capture.goal-switcher"
            />
          ) : null}

          {/* Inspector preview pill */}
          <View style={{ paddingHorizontal: space.lg }}>
            <InspectorPill
              summary={summary}
              details={[
                `Prompt: ${promptLevelLabel(state.promptLevel)}`,
                state.setting ? `Setting: ${state.setting}` : "Setting: (none)",
                isBehaviorGoal && state.abc ? "ABC: captured" : null,
                isIntervalGoal && state.intervalRecording
                  ? `Interval grid: ${state.intervalRecording.cells.filter((c) => c.observed).length}/${state.intervalRecording.cells.length}`
                  : null,
              ].filter((x): x is string => Boolean(x))}
              testID="capture.inspector-pill"
            />
          </View>

          {/* Result input — inline for non-interval, button-to-modal for interval */}
          <View style={{ paddingHorizontal: space.lg }}>
            <Card>
              {isIntervalGoal ? (
                <IntervalLauncher
                  recording={state.intervalRecording}
                  onOpen={() => setShowInterval(true)}
                  onAsk={() => intervalRefSheet.current?.open()}
                />
              ) : (
                <ResultInput
                  value={effective}
                  onChange={(r) => dispatch({ type: "set_result", result: r })}
                  criterionValue={goal.criterionValue ? Number(goal.criterionValue) : null}
                />
              )}
            </Card>
          </View>

          {/* Prompt level row + reference */}
          <View style={{ paddingHorizontal: space.lg, gap: space.xs }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text
                variant="label"
                color={colors.textMuted}
                style={{ textTransform: "uppercase" }}
              >
                Prompt level
              </Text>
              <Pressable
                onPress={() => promptRefSheet.current?.open()}
                hitSlop={12}
                testID="capture.prompt-help"
              >
                <Text variant="caption" color={colors.accent}>
                  Texas codes ?
                </Text>
              </Pressable>
            </View>
            <PromptRow
              value={state.promptLevel}
              onChange={(p) => dispatch({ type: "set_prompt", promptLevel: p })}
            />
          </View>

          {/* ABC button — behavior goals only */}
          {isBehaviorGoal ? (
            <View style={{ paddingHorizontal: space.lg }}>
              <Pressable
                onPress={() => setShowAbc(true)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  backgroundColor: state.abc ? colors.successSubtle : colors.bgMuted,
                  borderRadius: 10,
                  paddingVertical: space.md,
                  paddingHorizontal: space.md,
                }}
                testID="capture.abc-launcher"
              >
                <View>
                  <Text variant="bodyStrong">A-B-C recording</Text>
                  <Text variant="caption" color={colors.textMuted}>
                    {state.abc
                      ? "Captured · tap to edit"
                      : "Required for behavior goals · tap to add"}
                  </Text>
                </View>
                <Text variant="bodyStrong" color={colors.accent}>
                  {state.abc ? "Edit" : "Add"}
                </Text>
              </Pressable>
            </View>
          ) : null}

          {/* More-details disclosure */}
          <View style={{ paddingHorizontal: space.lg }}>
            <Pressable
              onPress={() => dispatch({ type: "toggle_more" })}
              style={{ alignSelf: "flex-start" }}
            >
              <Text variant="caption" color={colors.accent}>
                {state.showMore ? "Hide details" : "More details"}
              </Text>
            </Pressable>
          </View>

          {state.showMore ? (
            <View style={{ paddingHorizontal: space.lg }}>
              <Card>
                <View style={{ gap: space.md }}>
                  <LabeledInput
                    label="Setting"
                    value={state.setting}
                    onChange={(v) => dispatch({ type: "set_setting", setting: v })}
                    placeholder="e.g. resource room"
                  />
                  <LabeledInput
                    label="Group size"
                    value={state.groupSize}
                    onChange={(v) => dispatch({ type: "set_group_size", groupSize: v })}
                    keyboardType="number-pad"
                  />
                  <LabeledInput
                    label="Notes"
                    value={state.notes}
                    onChange={(v) => dispatch({ type: "set_notes", notes: v })}
                    multiline
                    placeholder="Anything worth remembering"
                  />
                </View>
              </Card>
            </View>
          ) : null}
        </ScrollView>

        {/* Sticky save bar */}
        <View
          style={{
            padding: space.lg,
            paddingTop: space.sm,
            backgroundColor: colors.bg,
            borderTopWidth: 1,
            borderTopColor: colors.border,
          }}
        >
          <Pressable
            onLongPress={() => performSave({ silent: true })}
            delayLongPress={1500}
          >
            <Button
              label={save.isPending ? "Saving…" : "Save observation"}
              onPress={() => performSave()}
              disabled={!canSave}
              loading={save.isPending}
              size="lg"
              fullWidth
              haptic="impact"
              testID="capture.save-button"
            />
          </Pressable>
          <Text
            variant="micro"
            color={colors.textMuted}
            style={{ textAlign: "center", marginTop: 4 }}
          >
            Long-press to save without confirmation
          </Text>
        </View>
      </KeyboardAvoidingView>

      {/* Toast — overlays the whole screen */}
      <Toast
        message={toastMessage}
        onClear={() => setToastMessage(null)}
        testID="capture.toast"
      />

      {/* Modals */}
      <AbcModal
        visible={showAbc}
        initial={state.abc}
        initialBehaviorFunction={state.behaviorFunction}
        onSave={(abc, fn) => {
          dispatch({ type: "set_abc", abc });
          dispatch({ type: "set_behavior_function", behaviorFunction: fn });
          setShowAbc(false);
        }}
        onCancel={() => setShowAbc(false)}
      />

      <IntervalRecorderModal
        visible={showInterval}
        initial={state.intervalRecording}
        onSave={(result, recording) => {
          dispatch({ type: "set_interval_recording", intervalRecording: recording, result });
          setShowInterval(false);
        }}
        onCancel={() => setShowInterval(false)}
      />

      {/* Reference sheets (rendered above modals) */}
      <BottomSheet ref={promptRefSheet} title="Texas Task Analysis prompt codes" testID="capture.reference-sheet">
        {(Object.keys(PROMPT_LEVEL_DEFINITIONS) as (keyof typeof PROMPT_LEVEL_DEFINITIONS)[]).map(
          (k) => (
            <DefBlock key={k} def={PROMPT_LEVEL_DEFINITIONS[k]} />
          ),
        )}
      </BottomSheet>

      <BottomSheet
        ref={measurementRefSheet}
        title={MEASUREMENT_TYPE_DEFINITIONS[goal.measurementType].term}
      >
        <DefBlock def={MEASUREMENT_TYPE_DEFINITIONS[goal.measurementType]} />
      </BottomSheet>

      <BottomSheet ref={intervalRefSheet} title="Interval recording methods">
        {(["MTS", "WI", "PI"] as const).map((m) => (
          <DefBlock key={m} def={INTERVAL_METHOD_DEFINITIONS[m]} />
        ))}
      </BottomSheet>
    </SafeAreaView>
  );
}

function StickyGoalHeader({
  goal,
  expanded,
  onToggle,
  onAskMeasurement,
}: {
  goal: Goal;
  expanded: boolean;
  onToggle: () => void;
  onAskMeasurement: () => void;
}) {
  const { colors, space, shadow } = useTheme();
  const { label } = measurementLabel(goal.measurementType);
  const criterion = goal.criterionValue
    ? `${goal.criterionValue}${goal.criterionUnit ? ` ${goal.criterionUnit}` : ""}`
    : null;
  return (
    <View
      style={{
        backgroundColor: colors.bgElevated,
        paddingHorizontal: space.lg,
        paddingVertical: space.md,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        gap: space.xs,
        ...shadow.sm,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <Chip label={label} />
        {criterion ? <Chip label={`target ${criterion}`} /> : null}
        <View style={{ flex: 1 }} />
        <Pressable onPress={onAskMeasurement} hitSlop={12}>
          <Text variant="caption" color={colors.accent}>
            About ?
          </Text>
        </Pressable>
      </View>
      <Pressable onPress={onToggle}>
        <Text variant="bodyStrong" numberOfLines={expanded ? undefined : 2}>
          {goal.statement}
        </Text>
      </Pressable>
    </View>
  );
}

function IntervalLauncher({
  recording,
  onOpen,
  onAsk,
}: {
  recording: IntervalRecording | null;
  onOpen: () => void;
  onAsk: () => void;
}) {
  const { colors, space } = useTheme();
  const observed = recording?.cells.filter((c) => c.observed).length ?? 0;
  const total = recording?.cells.length ?? 10;
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text
          variant="label"
          color={colors.textMuted}
          style={{ textTransform: "uppercase" }}
        >
          Interval recording
        </Text>
        <Pressable onPress={onAsk} hitSlop={12}>
          <Text variant="caption" color={colors.accent}>
            MTS · WI · PI ?
          </Text>
        </Pressable>
      </View>
      <Text variant="caption" color={colors.textMuted}>
        {recording
          ? `Method ${recording.method} · ${observed}/${total} intervals observed`
          : "10-cell timed grid · MTS / WI / PI"}
      </Text>
      <Button
        label={recording ? "Edit interval grid" : "Start interval recorder"}
        size="md"
        variant={recording ? "secondary" : "primary"}
        onPress={onOpen}
        haptic="impact"
        testID="capture.interval-launcher"
      />
    </View>
  );
}

function DefBlock({ def }: { def: Definition }) {
  const { colors, space } = useTheme();
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="bodyStrong">{def.term}</Text>
      <Text variant="caption">{def.long}</Text>
      <Text variant="micro" color={colors.textMuted}>
        {def.citation.source} · {def.citation.year}
      </Text>
    </View>
  );
}

function LabeledInput({
  label,
  value,
  onChange,
  placeholder,
  keyboardType,
  multiline,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  keyboardType?: "default" | "number-pad";
  multiline?: boolean;
}) {
  const { colors, radius, space, fontFamily } = useTheme();
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="label" color={colors.textMuted} style={{ textTransform: "uppercase" }}>
        {label}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textSubtle}
        keyboardType={keyboardType}
        multiline={multiline}
        style={{
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.md,
          paddingHorizontal: space.md,
          paddingVertical: space.sm,
          minHeight: multiline ? 72 : 40,
          fontFamily: fontFamily.regular,
          fontSize: 15,
          color: colors.text,
          backgroundColor: colors.bgElevated,
          textAlignVertical: multiline ? "top" : "center",
        }}
      />
    </View>
  );
}

// Build the InspectorPill summary line. e.g. "7/10 · independent" or
// "frequency 4 · gestural".
function buildSummary(
  result: MeasurementResult,
  promptLevel: string,
  setting: string,
): string {
  const promptShort = promptLevel === "independent" ? "ind." : promptLevelLabel(promptLevel);
  const setSuffix = setting.trim() ? ` · ${setting.trim()}` : "";
  switch (result.kind) {
    case "trial":
    case "percent":
      return `${result.trialsCorrect}/${result.trialsTotal} · ${promptShort}${setSuffix}`;
    case "frequency":
      return `${result.count} events · ${promptShort}${setSuffix}`;
    case "duration":
      return `${result.seconds}s · ${promptShort}${setSuffix}`;
    case "rate":
      return `${result.count}/${result.minutes}min · ${promptShort}${setSuffix}`;
    case "rubric":
      return `level ${result.level} · ${promptShort}${setSuffix}`;
    case "interval":
      return `${result.observed}/${result.total} (${result.method}) · ${promptShort}${setSuffix}`;
  }
}

function composeMetadata(
  intervalRecording: IntervalRecording | null,
  isBehavior: boolean,
  state: CaptureState,
) {
  const md: Record<string, unknown> = {};
  if (intervalRecording) md.intervalRecording = intervalRecording;
  if (isBehavior && state.abc) md.abc = state.abc;
  if (isBehavior && state.behaviorFunction) md.behaviorFunction = state.behaviorFunction;
  return Object.keys(md).length > 0 ? md : undefined;
}

function formatTime(d: Date): string {
  const h = d.getHours();
  const m = d.getMinutes().toString().padStart(2, "0");
  const ampm = h >= 12 ? "pm" : "am";
  const h12 = ((h + 11) % 12) + 1;
  return `${h12}:${m}${ampm}`;
}
