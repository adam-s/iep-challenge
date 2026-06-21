import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import {
  useStudent,
  useStudentGoals,
  useStudentInteractions,
  useStudentProgress,
  useStudentSupports,
  usePatchStudent,
  type StudentPatchInput,
} from "../api/endpoints";
import {
  AvatarLg,
  BottomSheet,
  Button,
  Card,
  Chip,
  MasteryBar,
  RecencyRibbon,
  SegmentedControl,
  Sparkline,
  Text,
  type BottomSheetHandle,
  type RibbonPoint,
} from "../design/primitives";
import { useTheme } from "../design/theme";
import { measurementLabel, promptLevelLabel } from "../lib/measurement";
import { formatRelative } from "../lib/time";
import {
  ELIGIBILITY_VALUES,
  GRADE_OPTIONS,
  MEASUREMENT_TYPES,
  type EligibilityValue,
  type Goal,
  type GoalProgress,
  type Interaction,
  type MeasurementType,
  type Student,
  type Support,
} from "../lib/types";
import type { CaseloadTabParamList } from "../navigation/types";

type Props = NativeStackScreenProps<CaseloadTabParamList, "StudentDetail">;

// StudentDetail — the canonical "everything about this student" surface.
//
// Header: editable card (port of desktop's StudentHeaderCard, but with the
// order-insensitive set comparison we said we'd ship — the desktop's index-
// based diff treats [a,b] and [b,a] as different, which is wrong).
//
// Body: SegmentedControl (Goals / Supports / Recent / Progress). All four
// panels stay mounted with `display: none` on inactive — preserves any
// scroll position + the TanStack cache stays warm so a tab switch is
// instantaneous, no spinner.
//
// Each panel relates to the others through shared visual language:
// - Goals + Progress both use the goal as the unit; Goals shows the rule
//   (statement, criterion), Progress shows the trace (sparkline). Same goal
//   ID → same card position relative to its peers in both tabs.
// - Recent shows interactions, ordered by capturedAt desc — the same ordering
//   the Caseload "last logged" sort uses, so a teacher predicting what's at
//   the top of Recent is right.

type TabKey = "goals" | "supports" | "recent" | "progress";

const TABS: ReadonlyArray<{ value: TabKey; label: string }> = [
  { value: "goals", label: "Goals" },
  { value: "supports", label: "Supports" },
  { value: "recent", label: "Recent" },
  { value: "progress", label: "Progress" },
];

export function StudentDetailScreen({ navigation, route }: Props) {
  const { studentId, studentName } = route.params;
  const { space, colors } = useTheme();

  const studentQ = useStudent(studentId);
  const goalsQ = useStudentGoals(studentId);
  const progressQ = useStudentProgress(studentId);
  const supportsQ = useStudentSupports(studentId);
  const interactionsQ = useStudentInteractions(studentId);

  const [tab, setTab] = useState<TabKey>("goals");
  const [measurementFilter, setMeasurementFilter] = useState<MeasurementType | null>(null);

  const refreshing =
    studentQ.isRefetching ||
    goalsQ.isRefetching ||
    progressQ.isRefetching ||
    supportsQ.isRefetching ||
    interactionsQ.isRefetching;

  const refetchAll = () => {
    studentQ.refetch();
    goalsQ.refetch();
    progressQ.refetch();
    supportsQ.refetch();
    interactionsQ.refetch();
  };

  const goals = goalsQ.data ?? [];
  const supports = supportsQ.data ?? [];
  const interactions = interactionsQ.data ?? [];
  const progressByGoal = useMemo(
    () => new Map((progressQ.data ?? []).map((p) => [p.goalId, p])),
    [progressQ.data],
  );

  const filteredGoals = useMemo(
    () =>
      measurementFilter
        ? goals.filter((g) => g.measurementType === measurementFilter)
        : goals,
    [goals, measurementFilter],
  );

  if (studentQ.isLoading && !studentQ.data) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={colors.text} />
      </View>
    );
  }

  const student = studentQ.data;
  const openCapture = (goalId: string) =>
    navigation.getParent()?.getParent()?.navigate("Capture", {
      studentId,
      studentName,
      goalId,
    });

  return (
    <ScrollView
      testID="student.detail"
      contentContainerStyle={{
        padding: space.lg,
        gap: space.lg,
        paddingBottom: space.xxxl,
      }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refetchAll}
          tintColor={colors.text}
        />
      }
    >
      {student ? (
        <StudentHeaderCard student={student} fallbackName={studentName} />
      ) : (
        <Text variant="display">{studentName}</Text>
      )}

      <SegmentedControl
        options={TABS}
        value={tab}
        onChange={setTab}
        testID="student.tabs"
      />

      {/* All panels mount and stay mounted; we toggle `display` so the
          inactive panels keep their scroll + cache state but don't paint.
          On RN this is honored as long as no parent passes `pointerEvents`
          incorrectly. */}
      <View style={{ display: tab === "goals" ? "flex" : "none", gap: space.md }}>
        <GoalsTab
          goals={filteredGoals}
          totalGoals={goals.length}
          progressByGoal={progressByGoal}
          measurementFilter={measurementFilter}
          onChangeFilter={setMeasurementFilter}
          onOpenCapture={openCapture}
          loading={goalsQ.isLoading}
        />
      </View>

      <View style={{ display: tab === "supports" ? "flex" : "none", gap: space.md }}>
        <SupportsTab supports={supports} loading={supportsQ.isLoading} />
      </View>

      <View style={{ display: tab === "recent" ? "flex" : "none", gap: space.md }}>
        <RecentTab
          interactions={interactions}
          goals={goals}
          loading={interactionsQ.isLoading}
        />
      </View>

      <View style={{ display: tab === "progress" ? "flex" : "none", gap: space.md }}>
        <ProgressTab goals={goals} progressByGoal={progressByGoal} />
      </View>
    </ScrollView>
  );
}

// -----------------------------------------------------------------------------
// Editable header
// -----------------------------------------------------------------------------

function StudentHeaderCard({
  student,
  fallbackName,
}: {
  student: Student;
  fallbackName: string;
}) {
  const { colors, space } = useTheme();
  const patchStudent = usePatchStudent(student.id);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<StudentPatchInput>({});
  const [error, setError] = useState<string | null>(null);
  const eligibilitySheet = useRef<BottomSheetHandle>(null);
  const gradeSheet = useRef<BottomSheetHandle>(null);

  // Re-seed the draft any time the upstream record changes (refetch / mutation
  // success). Keeps fresh, but only when not actively editing — never trample
  // a teacher's in-progress changes.
  useEffect(() => {
    if (!editing) setDraft({});
  }, [student, editing]);

  const merged = mergeStudent(student, draft);
  const dirty = isDirty(student, merged);

  const cancel = () => {
    setDraft({});
    setError(null);
    setEditing(false);
  };

  const save = () => {
    setError(null);
    // Diff the draft against the upstream record, send only changed fields.
    // Server will accept partial PATCH per its zod schema.
    const patch: StudentPatchInput = {};
    if (merged.legalName !== student.legalName) patch.legalName = merged.legalName;
    if (merged.preferredName !== student.preferredName)
      patch.preferredName = merged.preferredName || null;
    if (merged.dob !== student.dob) patch.dob = merged.dob || null;
    if (merged.gradeLevel !== student.gradeLevel)
      patch.gradeLevel = merged.gradeLevel || null;
    if (!sameSet(merged.eligibilityCategories, student.eligibilityCategories))
      patch.eligibilityCategories = merged.eligibilityCategories;
    if (merged.isEmergentBilingual !== student.isEmergentBilingual)
      patch.isEmergentBilingual = merged.isEmergentBilingual;

    patchStudent.mutate(patch, {
      onSuccess: () => {
        setDraft({});
        setEditing(false);
      },
      onError: (e) => setError((e as Error).message),
    });
  };

  const display = editing ? merged : student;
  const name = display.preferredName || display.legalName || fallbackName;
  const gradeLabel = labelForGrade(display.gradeLevel);

  // Footer mirrors every other card: meta strip under the hairline. Hidden
  // while editing because the inline form already enumerates eligibility.
  const showFooterChips =
    !editing &&
    (display.eligibilityCategories.length > 0 || display.isEmergentBilingual);

  return (
    <Card
      footer={
        showFooterChips ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {display.eligibilityCategories.map((c) => (
              <Chip key={c} label={prettyEligibility(c)} />
            ))}
            {display.isEmergentBilingual ? <Chip label="EB" /> : null}
          </View>
        ) : undefined
      }
    >
      <View style={{ gap: space.md }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: space.md,
          }}
        >
          <AvatarLg name={name} size={56} tone="muted" />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="display" style={{ fontSize: 24, lineHeight: 28 }} numberOfLines={1}>
              {name}
            </Text>
            <Text variant="caption" color={colors.textMuted}>
              {[gradeLabel, display.dob ? `DOB ${display.dob}` : null]
                .filter(Boolean)
                .join(" · ") || "No grade or DOB on file"}
            </Text>
          </View>
          <Pressable
            onPress={() => (editing ? cancel() : setEditing(true))}
            hitSlop={12}
            testID="student.header.edit-toggle"
          >
            <Text variant="caption" color={colors.accent}>
              {editing ? "Cancel" : "Edit"}
            </Text>
          </Pressable>
        </View>

        {editing ? (
          <View style={{ gap: space.md }}>
            <FieldText
              label="Legal name"
              value={merged.legalName}
              onChange={(v) => setDraft((d) => ({ ...d, legalName: v }))}
            />
            <FieldText
              label="Preferred name"
              value={merged.preferredName ?? ""}
              placeholder="(none)"
              onChange={(v) => setDraft((d) => ({ ...d, preferredName: v || null }))}
            />
            <FieldPicker
              label="Grade"
              value={gradeLabel ?? "(unset)"}
              onPress={() => gradeSheet.current?.open()}
            />
            <FieldText
              label="Date of birth"
              value={merged.dob ?? ""}
              placeholder="YYYY-MM-DD"
              onChange={(v) => setDraft((d) => ({ ...d, dob: v || null }))}
              keyboardType="numbers-and-punctuation"
            />
            <FieldPicker
              label="Eligibility (Texas)"
              value={
                merged.eligibilityCategories.length === 0
                  ? "(none)"
                  : merged.eligibilityCategories.map(prettyEligibility).join(", ")
              }
              onPress={() => eligibilitySheet.current?.open()}
            />
            <FieldToggle
              label="Emergent bilingual"
              caption="Texas vocabulary; replaces 'English learner'."
              value={merged.isEmergentBilingual}
              onChange={(v) => setDraft((d) => ({ ...d, isEmergentBilingual: v }))}
            />

            {error ? (
              <Text variant="caption" color={colors.danger}>
                {error}
              </Text>
            ) : null}

            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: space.sm }}>
              <Button
                label="Cancel"
                variant="secondary"
                size="md"
                onPress={cancel}
              />
              <Button
                label={patchStudent.isPending ? "Saving…" : "Save changes"}
                size="md"
                onPress={save}
                disabled={!dirty || patchStudent.isPending}
                loading={patchStudent.isPending}
                haptic="impact"
                testID="student.header.save"
              />
            </View>
          </View>
        ) : null}
      </View>

      {/* Pickers */}
      <BottomSheet
        ref={gradeSheet}
        title="Grade"
        snapPoints={["55%"]}
      >
        {GRADE_OPTIONS.map((opt) => (
          <Pressable
            key={opt.value}
            onPress={() => {
              setDraft((d) => ({ ...d, gradeLevel: opt.value }));
              gradeSheet.current?.close();
            }}
            style={{
              paddingVertical: space.sm,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Text variant="bodyStrong">{opt.label}</Text>
            {merged.gradeLevel === opt.value ? (
              <Text variant="bodyStrong" color={colors.accent}>
                ✓
              </Text>
            ) : null}
          </Pressable>
        ))}
      </BottomSheet>

      <BottomSheet
        ref={eligibilitySheet}
        title="Eligibility (Texas)"
        snapPoints={["75%"]}
      >
        {ELIGIBILITY_VALUES.map((v) => {
          const selected = merged.eligibilityCategories.includes(v);
          return (
            <Pressable
              key={v}
              onPress={() =>
                setDraft((d) => ({
                  ...d,
                  eligibilityCategories: toggleInArray(
                    d.eligibilityCategories ?? student.eligibilityCategories,
                    v,
                  ),
                }))
              }
              style={{
                paddingVertical: space.sm,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Text variant="bodyStrong">{prettyEligibility(v)}</Text>
              <Text variant="bodyStrong" color={selected ? colors.accent : colors.textSubtle}>
                {selected ? "✓" : "○"}
              </Text>
            </Pressable>
          );
        })}
      </BottomSheet>
    </Card>
  );
}

function FieldText({
  label,
  value,
  onChange,
  placeholder,
  keyboardType,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  keyboardType?: "default" | "numbers-and-punctuation";
}) {
  const { colors, radius, space, fontFamily } = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <Text variant="micro" color={colors.textMuted} style={{ textTransform: "uppercase" }}>
        {label}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textSubtle}
        keyboardType={keyboardType}
        style={{
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.md,
          paddingHorizontal: space.md,
          paddingVertical: space.sm,
          fontFamily: fontFamily.regular,
          fontSize: 15,
          color: colors.text,
          backgroundColor: colors.bgElevated,
        }}
      />
    </View>
  );
}

function FieldPicker({
  label,
  value,
  onPress,
}: {
  label: string;
  value: string;
  onPress: () => void;
}) {
  const { colors, radius, space } = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <Text variant="micro" color={colors.textMuted} style={{ textTransform: "uppercase" }}>
        {label}
      </Text>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => ({
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.md,
          paddingHorizontal: space.md,
          paddingVertical: space.md,
          backgroundColor: colors.bgElevated,
          opacity: pressed ? 0.7 : 1,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        })}
      >
        <Text variant="body" numberOfLines={2} style={{ flex: 1 }}>
          {value}
        </Text>
        <Text color={colors.textMuted}>▾</Text>
      </Pressable>
    </View>
  );
}

function FieldToggle({
  label,
  caption,
  value,
  onChange,
}: {
  label: string;
  caption?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const { colors, radius, space } = useTheme();
  return (
    <Pressable
      onPress={() => onChange(!value)}
      style={({ pressed }) => ({
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        paddingHorizontal: space.md,
        paddingVertical: space.md,
        backgroundColor: colors.bgElevated,
        opacity: pressed ? 0.7 : 1,
        flexDirection: "row",
        alignItems: "center",
        gap: space.md,
      })}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{label}</Text>
        {caption ? (
          <Text variant="caption" color={colors.textMuted}>
            {caption}
          </Text>
        ) : null}
      </View>
      <View
        style={{
          width: 44,
          height: 26,
          borderRadius: 13,
          padding: 3,
          backgroundColor: value ? colors.success : colors.trackOff,
          alignItems: value ? "flex-end" : "flex-start",
        }}
      >
        <View
          style={{
            width: 20,
            height: 20,
            borderRadius: 10,
            backgroundColor: colors.bgElevated,
          }}
        />
      </View>
    </Pressable>
  );
}

// -----------------------------------------------------------------------------
// Goals tab
// -----------------------------------------------------------------------------

function GoalsTab({
  goals,
  totalGoals,
  progressByGoal,
  measurementFilter,
  onChangeFilter,
  onOpenCapture,
  loading,
}: {
  goals: Goal[];
  totalGoals: number;
  progressByGoal: Map<string, GoalProgress>;
  measurementFilter: MeasurementType | null;
  onChangeFilter: (m: MeasurementType | null) => void;
  onOpenCapture: (goalId: string) => void;
  loading: boolean;
}) {
  const { colors, space } = useTheme();
  const presentTypes = useMemo(() => {
    const s = new Set<MeasurementType>();
    for (const g of goals) s.add(g.measurementType);
    // Order matches the canonical MEASUREMENT_TYPES sequence so the chip
    // strip reads consistently across students.
    return MEASUREMENT_TYPES.filter((m) => s.has(m));
  }, [goals]);

  if (loading && goals.length === 0) {
    return (
      <Card>
        <ActivityIndicator color={colors.text} />
      </Card>
    );
  }

  if (totalGoals === 0) {
    return (
      <Card>
        <View style={{ gap: space.xs }}>
          <Text variant="bodyStrong">No active goals on this IEP</Text>
          <Text variant="caption" color={colors.textMuted}>
            Open in Waypoint web to author goals — mobile is for capture only.
          </Text>
        </View>
      </Card>
    );
  }

  return (
    <View style={{ gap: space.md }}>
      {presentTypes.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: space.sm, paddingRight: space.lg }}
        >
          <Chip
            label="All forms"
            selected={measurementFilter === null}
            onPress={() => onChangeFilter(null)}
          />
          {presentTypes.map((m) => (
            <Chip
              key={m}
              label={measurementLabel(m).label}
              selected={measurementFilter === m}
              onPress={() =>
                onChangeFilter(measurementFilter === m ? null : m)
              }
            />
          ))}
        </ScrollView>
      ) : null}

      {goals.length === 0 ? (
        <Card>
          <Text variant="caption" color={colors.textMuted}>
            No goals match this measurement form.
          </Text>
        </Card>
      ) : null}

      {goals.map((g, idx) => (
        <GoalDetailCard
          key={g.id}
          goal={g}
          index={idx}
          progress={progressByGoal.get(g.id)}
          onPress={() => onOpenCapture(g.id)}
        />
      ))}
    </View>
  );
}

function GoalDetailCard({
  goal,
  index,
  progress,
  onPress,
}: {
  goal: Goal;
  index: number;
  progress: GoalProgress | undefined;
  onPress: () => void;
}) {
  const { colors, space } = useTheme();
  const { label } = measurementLabel(goal.measurementType);
  const criterion = goal.criterionValue
    ? `${goal.criterionValue}${goal.criterionUnit ? ` ${goal.criterionUnit}` : ""}`
    : null;
  const points = (progress?.weeks ?? []).map((w) => ({ value: w.value }));
  const baselineVal = points[0]?.value ?? 0;
  const currentVal = points[points.length - 1]?.value ?? baselineVal;
  const masteryDomain = masteryDomainFor(goal);
  // Trend color drives the sparkline stroke. The same green/amber the
  // Caseload row uses for trend7 — visual recognition carries across.
  const trendColor = trendForDelta(currentVal - baselineVal, colors);
  const hasData = points.length > 0;

  return (
    <Card
      onPress={onPress}
      accent
      testID={`goal.card.${index}`}
      footer={
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            flexWrap: "wrap",
            gap: space.sm,
          }}
        >
          <Chip label={goal.domain} />
          <Text variant="caption" color={colors.textMuted}>
            {label}
            {criterion ? ` · target ${criterion}` : ""}
            {hasData ? ` · ${points.length} weeks` : " · no data yet"}
          </Text>
        </View>
      }
    >
      <View style={{ gap: space.md, paddingRight: space.lg }}>
        {/* Padding-right keeps the title clear of the absolute chevron. */}
        <Text variant="bodyStrong">{goal.statement}</Text>

        {hasData && masteryDomain ? (
          <View style={{ gap: space.sm }}>
            <MasteryBar
              width={280}
              baseline={baselineVal}
              current={currentVal}
              criterion={masteryDomain.criterion}
              unit={masteryDomain.unit}
            />
            <Sparkline
              points={points}
              width={280}
              height={36}
              showDots
              trendColor={trendColor}
            />
          </View>
        ) : null}
      </View>
    </Card>
  );
}

// -----------------------------------------------------------------------------
// Supports tab
// -----------------------------------------------------------------------------

function SupportsTab({ supports, loading }: { supports: Support[]; loading: boolean }) {
  const { colors, space } = useTheme();

  if (loading && supports.length === 0) {
    return (
      <Card>
        <ActivityIndicator color={colors.text} />
      </Card>
    );
  }

  if (supports.length === 0) {
    return (
      <Card>
        <Text variant="caption" color={colors.textMuted}>
          No supports recorded for this student.
        </Text>
      </Card>
    );
  }

  // Group by supportType so a teacher can scan accommodations vs.
  // modifications vs. instructional supports as visual blocks.
  const grouped = new Map<string, Support[]>();
  for (const s of supports) {
    const k = s.supportType;
    const arr = grouped.get(k) ?? [];
    arr.push(s);
    grouped.set(k, arr);
  }

  return (
    <View style={{ gap: space.md }}>
      {Array.from(grouped.entries()).map(([type, group]) => (
        <View key={type} style={{ gap: space.xs }}>
          <Text
            variant="micro"
            color={colors.textMuted}
            style={{ textTransform: "uppercase" }}
          >
            {type.replaceAll("_", " ")}
          </Text>
          {group.map((s) => (
            <Card
              key={s.id}
              footer={[s.frequency, s.settingScope].filter(Boolean).join(" · ") || "—"}
            >
              <Text variant="bodyStrong">{s.description}</Text>
            </Card>
          ))}
        </View>
      ))}
    </View>
  );
}

// -----------------------------------------------------------------------------
// Recent tab
// -----------------------------------------------------------------------------

function RecentTab({
  interactions,
  goals,
  loading,
}: {
  interactions: Interaction[];
  goals: Goal[];
  loading: boolean;
}) {
  const { colors, space } = useTheme();

  if (loading && interactions.length === 0) {
    return (
      <Card>
        <ActivityIndicator color={colors.text} />
      </Card>
    );
  }

  if (interactions.length === 0) {
    return (
      <Card>
        <Text variant="caption" color={colors.textMuted}>
          No interactions logged yet for this student.
        </Text>
      </Card>
    );
  }

  // Goal lookup: each interaction references a goalId; the row shows a
  // short label for that goal so the teacher knows which goal a session
  // attached to.
  const goalById = new Map(goals.map((g) => [g.id, g]));

  // Build a recency ribbon — last 15 interactions, oldest left, newest right.
  // Ratio of result-vs-criterion drives dot color (green/blue/amber/red).
  // The ribbon is the at-a-glance "how have the recent sessions gone" signal
  // that complements the per-row detail below.
  const recent = interactions.slice(0, 15).reverse();
  const ribbon: RibbonPoint[] = recent.map((it) => ({
    ratio: ratioForInteraction(it, goalById.get(it.goalId)),
  }));

  return (
    <View style={{ gap: space.md }}>
      <Card>
        <View style={{ gap: space.sm }}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "baseline",
            }}
          >
            <Text
              variant="micro"
              color={colors.textMuted}
              style={{ textTransform: "uppercase" }}
            >
              Recent {ribbon.length} sessions
            </Text>
            <Text variant="micro" color={colors.textMuted}>
              ← older · newer →
            </Text>
          </View>
          <RecencyRibbon points={ribbon} width={280} />
        </View>
      </Card>

      {interactions.map((it, idx) => {
        const goal = goalById.get(it.goalId);
        const result = composeResultText(it, goal);
        return (
          <Card
            key={it.id}
            testID={`recent.row.${idx}`}
            footer={
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: space.sm,
                }}
              >
                <Chip label={promptLevelLabel(it.promptLevel)} />
                <Text variant="caption" color={colors.textMuted}>
                  {[
                    result !== "—" ? result : null,
                    it.setting ? `setting · ${it.setting}` : null,
                    formatRelative(it.capturedAt),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
              </View>
            }
          >
            <Text variant="bodyStrong" numberOfLines={2}>
              {goal?.statement ?? "Goal"}
            </Text>
          </Card>
        );
      })}
    </View>
  );
}

// -----------------------------------------------------------------------------
// Progress tab
// -----------------------------------------------------------------------------

function ProgressTab({
  goals,
  progressByGoal,
}: {
  goals: Goal[];
  progressByGoal: Map<string, GoalProgress>;
}) {
  const { colors, space } = useTheme();

  if (goals.length === 0) {
    return (
      <Card>
        <Text variant="caption" color={colors.textMuted}>
          No goals to chart.
        </Text>
      </Card>
    );
  }

  return (
    <View style={{ gap: space.md }}>
      {goals.map((g, idx) => {
        const prog = progressByGoal.get(g.id);
        const points = (prog?.weeks ?? []).map((w) => ({ value: w.value }));
        const baselineVal = points[0]?.value ?? 0;
        const currentVal = points[points.length - 1]?.value ?? baselineVal;
        const trendColor = trendForDelta(currentVal - baselineVal, colors);
        const masteryDomain = masteryDomainFor(g);
        const hasData = points.length > 0;
        const { label } = measurementLabel(g.measurementType);
        const criterion = g.criterionValue
          ? `${g.criterionValue}${g.criterionUnit ? ` ${g.criterionUnit}` : ""}`
          : null;
        return (
          <Card
            key={g.id}
            testID={`progress.row.${idx}`}
            footer={
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: space.sm,
                }}
              >
                <Chip label={g.domain} />
                <Text variant="caption" color={colors.textMuted}>
                  {label}
                  {criterion ? ` · target ${criterion}` : ""}
                  {hasData ? ` · ${points.length} weeks` : " · no data yet"}
                </Text>
              </View>
            }
          >
            <View style={{ gap: space.md }}>
              <Text variant="bodyStrong" numberOfLines={2}>
                {g.statement}
              </Text>
              {hasData && masteryDomain ? (
                <View style={{ gap: space.sm }}>
                  <MasteryBar
                    width={280}
                    baseline={baselineVal}
                    current={currentVal}
                    criterion={masteryDomain.criterion}
                    unit={masteryDomain.unit}
                  />
                  <Sparkline
                    points={points}
                    width={280}
                    height={36}
                    showDots
                    trendColor={trendColor}
                  />
                </View>
              ) : null}
            </View>
          </Card>
        );
      })}
    </View>
  );
}

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

function mergeStudent(student: Student, draft: StudentPatchInput): Student {
  return {
    ...student,
    legalName: draft.legalName ?? student.legalName,
    preferredName:
      draft.preferredName !== undefined ? draft.preferredName : student.preferredName,
    dob: draft.dob !== undefined ? draft.dob : student.dob,
    gradeLevel: draft.gradeLevel !== undefined ? draft.gradeLevel : student.gradeLevel,
    eligibilityCategories:
      draft.eligibilityCategories ?? student.eligibilityCategories,
    isEmergentBilingual:
      draft.isEmergentBilingual ?? student.isEmergentBilingual,
  };
}

// Order-insensitive set comparison. The reason we depart from desktop's
// element-by-element-with-index check: a teacher who toggles a chip off
// then back on shouldn't be treated as having made a change. Set semantics
// match the user's mental model.
function sameSet<T extends string>(a: readonly T[], b: readonly T[]): boolean {
  if (a.length !== b.length) return false;
  const seen = new Set<T>(b);
  for (const v of a) if (!seen.has(v)) return false;
  return true;
}

function isDirty(student: Student, merged: Student): boolean {
  return (
    merged.legalName.trim() !== student.legalName ||
    (merged.preferredName ?? null) !== (student.preferredName ?? null) ||
    (merged.dob ?? null) !== (student.dob ?? null) ||
    (merged.gradeLevel ?? null) !== (student.gradeLevel ?? null) ||
    !sameSet(merged.eligibilityCategories, student.eligibilityCategories) ||
    merged.isEmergentBilingual !== student.isEmergentBilingual
  );
}

function toggleInArray<T>(arr: readonly T[], v: T): T[] {
  return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
}

function labelForGrade(g: string | null): string | null {
  if (!g) return null;
  return GRADE_OPTIONS.find((o) => o.value === g)?.label ?? `Grade ${g}`;
}

function prettyEligibility(v: EligibilityValue | string): string {
  return v.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

// Map a goal's criterion into the same numeric domain as its progress
// values. The progress endpoint averages `resultValue` per week; for trial/
// percent goals, that value is a percentage 0-100, so the criterion has to
// be expressed on the same percentage scale (which we derive from the
// target string when criterionUnit is in counts of trials/steps). For other
// measurement types, the criterion is already in the same unit as the
// stored value, so we pass it through. Units are abbreviated for the bar —
// the card footer carries the full unit name for context.
function masteryDomainFor(
  goal: Goal,
): { criterion: number; unit: string | undefined } | null {
  const crit = goal.criterionValue ? Number(goal.criterionValue) : null;
  if (crit == null) return null;
  if (goal.measurementType === "trial") {
    // Try to read "of N" from the target string; fall back to assuming the
    // criterion IS the count and the implied total is 10 (matches seed).
    const m = goal.target?.match(/of\s+(\d+)/i);
    const total = m ? Number(m[1]) : 10;
    const critPct = (crit / total) * 100;
    return { criterion: critPct, unit: "%" };
  }
  if (goal.measurementType === "percent") {
    return { criterion: crit, unit: "%" };
  }
  return { criterion: crit, unit: compactUnit(goal.criterionUnit) };
}

// Squash long unit names into 1-3 char abbreviations so the MasteryBar
// labels never run into each other. The full unit still renders in the
// card footer ("target 600 seconds"), so this is purely a fit-on-the-bar
// concern. Unrecognized units pass through unchanged.
function compactUnit(unit: string | null | undefined): string | undefined {
  if (!unit) return undefined;
  const u = unit.trim().toLowerCase();
  if (!u) return undefined;
  if (u === "%" || u.includes("percent")) return "%";
  if (u === "s" || u.startsWith("second") || u === "sec" || u === "secs") return "s";
  if (u.startsWith("minute") || u === "min" || u === "mins") return "min";
  if (u.startsWith("hour") || u === "hr" || u === "hrs") return "hr";
  if (u.includes("interval")) return "iv";
  if (u.includes("trial")) return "trials";
  if (u === "of total") return "";
  return unit;
}

function trendForDelta(
  delta: number,
  colors: { success: string; warning: string; textSubtle: string },
): string {
  if (delta > 0.01) return colors.success;
  if (delta < -0.01) return colors.warning;
  return colors.textSubtle;
}

// Score 0..1 — how close did this interaction come to its goal's criterion?
// Drives the per-dot color in RecencyRibbon. Reuses masteryDomainFor so the
// units the ribbon compares (percent vs. percent / count vs. count) line up
// the same way they do in MasteryBar — same goal, same notion of "achieved."
function ratioForInteraction(it: Interaction, goal: Goal | undefined): number {
  if (!goal) return 0;
  const domain = masteryDomainFor(goal);
  if (!domain || domain.criterion === 0) return 0;
  const isTrialPercent = goal.measurementType === "trial" || goal.measurementType === "percent";
  let observed: number | null = null;
  if (isTrialPercent && it.resultTrialsTotal != null && it.resultTrialsCorrect != null) {
    observed = (it.resultTrialsCorrect / Math.max(1, it.resultTrialsTotal)) * 100;
  } else if (it.resultValue != null) {
    observed = Number(it.resultValue);
  }
  if (observed == null || !Number.isFinite(observed)) return 0;
  return Math.min(1, observed / domain.criterion);
}

function composeResultText(it: Interaction, goal: Goal | undefined): string {
  if (it.resultTrialsTotal != null && it.resultTrialsCorrect != null) {
    return `${it.resultTrialsCorrect}/${it.resultTrialsTotal}`;
  }
  if (it.resultValue != null) {
    const unit = goal?.criterionUnit ?? goal?.measurementType ?? "";
    return `${it.resultValue}${unit ? ` ${unit}` : ""}`;
  }
  return "—";
}
