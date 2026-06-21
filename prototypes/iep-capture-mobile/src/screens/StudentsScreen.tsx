import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { useStudents } from "../api/endpoints";
import {
  AvatarLg,
  BottomSheet,
  Card,
  Chip,
  StatTile,
  Text,
  type BottomSheetHandle,
} from "../design/primitives";
import { useTheme } from "../design/theme";
import { isStale, STALE_THRESHOLD_DAYS } from "../lib/caseload-rules";
import { formatRelative, parseTs } from "../lib/time";
import type { CaseloadStudent } from "../lib/types";
import type { CaseloadTabParamList } from "../navigation/types";

type Props = NativeStackScreenProps<CaseloadTabParamList, "Students">;

// Caseload landing screen. The teacher's at-a-glance dashboard:
//   • 2x2 stat tiles — derived client-side from the row list (no extra fetch)
//   • Search by name or grade
//   • Multi-select eligibility filter, EB toggle, trend filter
//   • Sort sheet (Name / Grade / Last logged / Trend)
//   • Row component with Avatar, capped chips, last-logged, trend glyph
//
// Stale threshold lives in lib/caseload-rules so the timeline + stat tile +
// row marker can never disagree.

type EbFilter = "all" | "yes" | "no";
type TrendFilter = "all" | "up" | "flat" | "down";
type SortKey = "lastLogged" | "name" | "grade" | "trend";

const SORT_LABEL: Record<SortKey, string> = {
  lastLogged: "Last logged",
  name: "Name",
  grade: "Grade",
  trend: "Trend",
};

// Single source of truth for trend visualization. The stat tile, the filter
// chip, and the per-row glyph all consume from this map so a teacher learns
// the symbol+color once and recognizes it everywhere on the screen. (This is
// the "attention layer" relationship: a single concept, three render layers,
// one visual identity.)
const TREND_VISUAL = {
  up: { glyph: "↗", color: "#16A34A", label: "Up" },
  flat: { glyph: "●", color: "#A1A1AA", label: "Flat" },
  down: { glyph: "↘", color: "#D97706", label: "Down" },
} as const;
const TRENDS: ReadonlyArray<keyof typeof TREND_VISUAL> = ["up", "flat", "down"];

export function StudentsScreen({ navigation }: Props) {
  const { colors, space } = useTheme();
  const { data, isLoading, refetch, isRefetching, error } = useStudents();
  const sortSheet = useRef<BottomSheetHandle>(null);

  const [search, setSearch] = useState("");
  const [eligibilitySet, setEligibilitySet] = useState<Set<string>>(new Set());
  const [eb, setEb] = useState<EbFilter>("all");
  const [trend, setTrend] = useState<TrendFilter>("all");
  const [sortBy, setSortBy] = useState<SortKey>("lastLogged");

  const rows = data ?? [];

  // Distinct eligibility categories present in the loaded caseload — drives
  // the filter pills. Keeps the chip strip honest: we never offer a category
  // that filters to zero.
  const eligibilityOptions = useMemo(() => {
    const present = new Set<string>();
    for (const r of rows) for (const c of r.eligibilityCategories) present.add(c);
    return Array.from(present).sort();
  }, [rows]);

  const metrics = useMemo(() => computeMetrics(rows), [rows]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (eligibilitySet.size > 0) {
        const hit = r.eligibilityCategories.some((c) => eligibilitySet.has(c));
        if (!hit) return false;
      }
      if (eb === "yes" && !r.isEmergentBilingual) return false;
      if (eb === "no" && r.isEmergentBilingual) return false;
      if (trend !== "all" && r.trend7 !== trend) return false;
      const q = search.trim().toLowerCase();
      if (q) {
        const haystack = [r.legalName, r.preferredName ?? "", r.gradeLevel ?? ""]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [rows, eligibilitySet, eb, trend, search]);

  const sorted = useMemo(() => sortRows(filtered, sortBy), [filtered, sortBy]);

  const toggleEligibility = (v: string) => {
    setEligibilitySet((prev) => {
      const next = new Set(prev);
      if (next.has(v)) next.delete(v);
      else next.add(v);
      return next;
    });
  };

  if (isLoading && !data) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={colors.text} />
      </View>
    );
  }

  if (error && !data) {
    return (
      <View
        style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: space.lg }}
      >
        <Text variant="heading" align="center">
          Couldn't reach the server
        </Text>
        <Text variant="caption" color={colors.textMuted} align="center">
          {String((error as Error).message)}
        </Text>
      </View>
    );
  }

  const filtersActive =
    eligibilitySet.size > 0 || eb !== "all" || trend !== "all" || search.trim().length > 0;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        testID="students.list"
        data={sorted}
        keyExtractor={(s) => s.id}
        contentContainerStyle={{
          paddingHorizontal: space.lg,
          paddingTop: space.lg,
          paddingBottom: space.xxxl,
          gap: space.sm,
        }}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.text} />
        }
        ListHeaderComponent={
          <View style={{ gap: space.lg, marginBottom: space.sm }}>
            {/* Title row: name on the left, sort affordance on the right.
                Putting Sort in the title row visually separates it from the
                filters below — different control class, different placement. */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-end",
                justifyContent: "space-between",
              }}
            >
              <Text variant="display">Caseload</Text>
              <Pressable
                onPress={() => sortSheet.current?.open()}
                hitSlop={12}
                testID="caseload.sort-trigger"
                style={{ paddingBottom: 4 }}
              >
                <Text variant="caption" color={colors.accent}>
                  Sort: {SORT_LABEL[sortBy]} ▾
                </Text>
              </Pressable>
            </View>

            {/* 2x2 stat tile grid — flexbox wrap so it stays a 2-col grid on
                phones and naturally extends to 4 columns on iPad. The
                trending-up + stale tiles use the canonical trend/warning
                colors so the same colors recur in the row glyphs below. */}
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: space.sm,
              }}
            >
              <StatTile
                glyph="◉"
                label="Active"
                value={metrics.activeStudents}
                description="Students"
                testID="caseload.stat.active"
              />
              <StatTile
                glyph="◆"
                label="Goals"
                value={metrics.totalGoals}
                description="Across caseload"
                testID="caseload.stat.goals"
              />
              <StatTile
                glyph={TREND_VISUAL.up.glyph}
                glyphColor={TREND_VISUAL.up.color}
                label="Trending up · 7d"
                value={metrics.trendingUp}
                description="Vs. prior week"
                testID="caseload.stat.trending"
              />
              <StatTile
                glyph="●"
                glyphColor={metrics.staleCount > 0 ? colors.warning : colors.textSubtle}
                label={`Stale ≥ ${STALE_THRESHOLD_DAYS}d`}
                value={metrics.staleCount}
                description={metrics.staleCount > 0 ? "Needs attention" : "All fresh"}
                highlight={metrics.staleCount > 0}
                testID="caseload.stat.stale"
              />
            </View>

            {/* Search input */}
            <SearchInput value={search} onChange={setSearch} />

            {/* Trend + EB filter chips. These are quick toggles — small
                cardinality, sit on their own row so a teacher can find them
                without scrolling past long eligibility names. */}
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: space.sm,
              }}
            >
              {TRENDS.map((k) => {
                const v = TREND_VISUAL[k];
                return (
                  <TrendChip
                    key={k}
                    glyph={v.glyph}
                    color={v.color}
                    label={v.label}
                    selected={trend === k}
                    onPress={() => setTrend(trend === k ? "all" : k)}
                  />
                );
              })}
              <Chip
                label="EB only"
                selected={eb === "yes"}
                onPress={() => setEb(eb === "yes" ? "all" : "yes")}
              />
            </View>

            {/* Eligibility filter chips — separate row, single tappable
                taxonomic dimension. Horizontally scrollable so a long list
                doesn't push the row list off the fold. */}
            {eligibilityOptions.length > 0 ? (
              <View style={{ gap: space.xs }}>
                <Text
                  variant="micro"
                  color={colors.textMuted}
                  style={{ textTransform: "uppercase" }}
                >
                  Eligibility
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: space.sm, paddingRight: space.lg }}
                >
                  {eligibilityOptions.map((v) => (
                    <Chip
                      key={v}
                      label={prettyEligibility(v)}
                      selected={eligibilitySet.has(v)}
                      onPress={() => toggleEligibility(v)}
                    />
                  ))}
                </ScrollView>
              </View>
            ) : null}

            {filtersActive ? (
              <Pressable
                onPress={() => {
                  setSearch("");
                  setEligibilitySet(new Set());
                  setEb("all");
                  setTrend("all");
                }}
                hitSlop={8}
              >
                <Text variant="caption" color={colors.accent}>
                  Clear filters · showing {sorted.length} of {rows.length}
                </Text>
              </Pressable>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          <View style={{ padding: space.xl, alignItems: "center" }}>
            <Text variant="caption" color={colors.textMuted}>
              {rows.length === 0
                ? "No students yet."
                : "No students match the current filters."}
            </Text>
          </View>
        }
        renderItem={({ item, index }) => (
          <StudentRow
            student={item}
            index={index}
            onPress={() =>
              navigation.push("StudentDetail", {
                studentId: item.id,
                studentName: item.preferredName ?? item.legalName,
              })
            }
          />
        )}
      />

      {/* Sort sheet — kept lightweight; tapping any option closes the sheet
          and applies the sort. */}
      <BottomSheet
        ref={sortSheet}
        title="Sort caseload"
        snapPoints={["35%"]}
      >
        {(["lastLogged", "name", "grade", "trend"] as SortKey[]).map((k) => (
          <Pressable
            key={k}
            onPress={() => {
              setSortBy(k);
              sortSheet.current?.close();
            }}
            style={{
              paddingVertical: space.md,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Text variant="bodyStrong">{SORT_LABEL[k]}</Text>
            {sortBy === k ? (
              <Text variant="bodyStrong" color={colors.accent}>
                ✓
              </Text>
            ) : null}
          </Pressable>
        ))}
      </BottomSheet>
    </View>
  );
}

function SearchInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const { colors, radius, space, fontFamily } = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: space.sm,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        paddingHorizontal: space.md,
        backgroundColor: colors.bgElevated,
      }}
    >
      <Text color={colors.textMuted} style={{ fontSize: 16 }}>
        ⌕
      </Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder="Search by name or grade"
        placeholderTextColor={colors.textSubtle}
        autoCorrect={false}
        autoCapitalize="none"
        testID="caseload.search"
        style={{
          flex: 1,
          paddingVertical: space.md,
          fontFamily: fontFamily.regular,
          fontSize: 15,
          color: colors.text,
        }}
      />
      {value ? (
        <Pressable onPress={() => onChange("")} hitSlop={12}>
          <Text color={colors.textMuted} style={{ fontSize: 18 }}>
            ×
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// Trend filter chip — same colored glyph as the row glyph + stat tile glyph
// so a teacher recognizes the trend signature without re-learning per
// surface.
function TrendChip({
  glyph,
  color,
  label,
  selected,
  onPress,
}: {
  glyph: string;
  color: string;
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors, radius, space } = useTheme();
  const bg = selected ? colors.primary : colors.bgElevated;
  const fg = selected ? colors.primaryText : colors.text;
  const border = selected ? colors.primary : colors.border;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 4,
          paddingVertical: space.xs,
          paddingHorizontal: space.sm,
          borderRadius: radius.pill,
          borderWidth: 1,
          borderColor: border,
          backgroundColor: bg,
        }}
      >
        <Text style={{ color: selected ? colors.primaryText : color, fontSize: 13 }}>
          {glyph}
        </Text>
        <Text variant="caption" color={fg}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

function StudentRow({
  student,
  index,
  onPress,
}: {
  student: CaseloadStudent;
  index: number;
  onPress: () => void;
}) {
  const { colors, space } = useTheme();
  const name = student.preferredName ?? student.legalName;
  const lastLogged = formatRelative(student.lastLoggedAt);
  const stale = isStale(student);
  const trend = TREND_VISUAL[student.trend7];
  // Eligibility chips can ellipsize on the row because the StudentDetail
  // header shows the full set — this row is a list affordance, not the
  // canonical surface.
  const visibleChips = student.eligibilityCategories.slice(0, 2);
  const overflow = student.eligibilityCategories.length - visibleChips.length;
  const gradePart = student.gradeLevel ? `Grade ${student.gradeLevel}` : null;

  return (
    <Card
      onPress={onPress}
      testID={`students.row.${index}`}
      footer={
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            flexWrap: "wrap",
            gap: space.sm,
          }}
        >
          {visibleChips.map((c) => (
            <Chip key={c} label={prettyEligibility(c)} />
          ))}
          {overflow > 0 ? <Chip label={`+${overflow}`} /> : null}
          {student.isEmergentBilingual ? <Chip label="EB" /> : null}
          <Text variant="caption" color={colors.textMuted}>
            <Text style={{ color: trend.color }}>{trend.glyph}</Text>
            {`  ${student.activeGoalCount} goal${student.activeGoalCount === 1 ? "" : "s"} · last logged ${lastLogged}`}
          </Text>
        </View>
      }
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: space.md,
          paddingRight: space.lg,
        }}
      >
        <View>
          <AvatarLg name={name} size={48} tone="muted" />
          {/* Stale dot — top-right of avatar. The same warning amber the
              stale stat tile uses, so the per-row marker and the aggregate
              tile are visibly the same signal. */}
          {stale ? (
            <View
              testID={`students.row.${index}.stale`}
              style={{
                position: "absolute",
                top: -2,
                right: -2,
                width: 12,
                height: 12,
                borderRadius: 6,
                backgroundColor: colors.warning,
                borderWidth: 2,
                borderColor: colors.bg,
              }}
            />
          ) : null}
        </View>

        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="heading" numberOfLines={1}>
            {name}
          </Text>
          {gradePart ? (
            <Text variant="caption" color={colors.textMuted}>
              {gradePart}
            </Text>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

function computeMetrics(rows: CaseloadStudent[]) {
  const now = Date.now();
  let totalGoals = 0;
  let trendingUp = 0;
  let staleCount = 0;
  for (const r of rows) {
    totalGoals += r.activeGoalCount;
    if (r.trend7 === "up") trendingUp += 1;
    if (isStale(r, now)) staleCount += 1;
  }
  return {
    activeStudents: rows.length,
    totalGoals,
    trendingUp,
    staleCount,
  };
}

function sortRows(rows: CaseloadStudent[], key: SortKey): CaseloadStudent[] {
  const trendRank: Record<CaseloadStudent["trend7"], number> = { up: 0, flat: 1, down: 2 };
  const copy = [...rows];
  copy.sort((a, b) => {
    switch (key) {
      case "name":
        return (a.preferredName ?? a.legalName).localeCompare(
          b.preferredName ?? b.legalName,
        );
      case "grade":
        return (a.gradeLevel ?? "").localeCompare(b.gradeLevel ?? "");
      case "trend":
        return trendRank[a.trend7] - trendRank[b.trend7];
      case "lastLogged":
      default: {
        const at = parseTs(a.lastLoggedAt) ?? 0;
        const bt = parseTs(b.lastLoggedAt) ?? 0;
        return bt - at;
      }
    }
  });
  return copy;
}

function prettyEligibility(v: string): string {
  // Snake_case → Title Case. Mirrors desktop's eligibility-picker display
  // logic without dragging in the full label dictionary.
  return v
    .replaceAll("_", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

