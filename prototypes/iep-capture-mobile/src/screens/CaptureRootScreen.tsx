import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { useStudents } from "../api/endpoints";
import {
  AvatarLg,
  Card,
  TimelineStrip,
  Text,
  type TimelineBlock,
} from "../design/primitives";
import { useTheme } from "../design/theme";
import { isStale } from "../lib/caseload-rules";
import {
  dayBoundsMin,
  findCurrentBlock,
  findNextBlock,
  formatHM,
  minutesNow,
  synthesizeSchedule,
} from "../lib/schedule";
import type { CaseloadStudent } from "../lib/types";
import type { CaptureTabParamList } from "../navigation/types";

type Props = NativeStackScreenProps<CaptureTabParamList, "CaptureRoot">;

// Today landing screen. The teacher's morning huddle on a phone — at-a-glance
// "what's now / what's next / who needs me / how's my day going."
//
// Composition:
// 1. Now-card  — current time + in-session OR between-sessions banner.
// 2. Timeline  — SVG day-strip with block-per-session, pulsing now line.
// 3. Roster    — today's students in time order, stale dots reused from
//                Caseload (same primitive, same color → instant recognition).
// 4. Stale     — up to 3 students who haven't been logged in 14d. Hidden
//                when zero so the screen stays calm on a fresh day.
//
// The schedule is synthesized client-side from the caseload (lib/schedule.ts)
// because the product doesn't yet have a Block table. Replace
// `synthesizeSchedule` with a fetched list when it does.

export function CaptureRootScreen({ navigation }: Props) {
  const { colors, space } = useTheme();
  const { data: students, isLoading } = useStudents();

  // Re-render once a minute so the now-card stays accurate without the
  // teacher pulling-to-refresh. 60s precision is enough — the timeline strip
  // animates its pulse on the UI thread; only the *position* changes once a
  // minute.
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(id);
  }, []);
  const nowMin = useMemo(() => minutesNow(), [tick]);
  const now = useMemo(() => new Date(), [tick]);

  if (isLoading || !students) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={colors.text} />
      </View>
    );
  }

  const schedule = synthesizeSchedule(students);
  const studentById = new Map(students.map((s) => [s.id, s]));
  const { start, end } = dayBoundsMin();
  const current = findCurrentBlock(schedule, nowMin);
  const next = findNextBlock(schedule, nowMin);
  const completed = schedule.filter((b) => b.endMin <= nowMin).length;
  const total = schedule.length;
  const staleStudents = students.filter((s) => isStale(s));

  const screenW = Dimensions.get("window").width;
  const stripW = screenW - space.lg * 2;

  const blocks: TimelineBlock[] = schedule.map((b) => ({
    id: b.studentId,
    label: initialsFor(b.studentName),
    startMin: b.startMin,
    endMin: b.endMin,
    warning: b.stale,
  }));

  const goToStudent = (studentId: string, studentName: string) =>
    navigation.getParent()?.navigate("CaseloadTab", {
      screen: "StudentDetail",
      params: { studentId, studentName },
    });

  return (
    <ScrollView
      testID="capture-root.screen"
      contentContainerStyle={{
        padding: space.lg,
        gap: space.lg,
        paddingBottom: space.xxxl,
      }}
    >
      {/* Greeting + clock — calm, low-density orientation. */}
      <View style={{ gap: space.xs }}>
        <Text
          variant="label"
          color={colors.textMuted}
          style={{ textTransform: "uppercase" }}
        >
          {greeting(now)} · {weekday(now)}
        </Text>
        <Text variant="display">{formatHM(nowMin)}</Text>
      </View>

      {/* Now-card — derived from current/next block. */}
      <NowCard
        current={current ? studentById.get(current.studentId) ?? null : null}
        currentBlock={
          current
            ? { startMin: current.startMin, endMin: current.endMin }
            : null
        }
        next={next ? studentById.get(next.studentId) ?? null : null}
        nextBlock={next ? { startMin: next.startMin } : null}
        nowMin={nowMin}
        onCapture={(s) => goToStudent(s.id, s.preferredName ?? s.legalName)}
        testID="today.now-card"
      />

      {/* Day strip — the centerpiece. */}
      <View style={{ gap: space.xs }}>
        <Text
          variant="label"
          color={colors.textMuted}
          style={{ textTransform: "uppercase" }}
        >
          Today's schedule
        </Text>
        <Card>
          <TimelineStrip
            width={stripW - space.md * 2}
            startMin={start}
            endMin={end}
            blocks={blocks}
            nowMin={nowMin}
            onPressBlock={(b) => {
              const s = studentById.get(b.id);
              if (s) goToStudent(s.id, s.preferredName ?? s.legalName);
            }}
          />
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: space.sm }}>
            <Text variant="caption" color={colors.textMuted}>
              {completed} of {total} blocks complete
            </Text>
            <Text variant="caption" color={colors.textMuted}>
              {current ? "1 in progress" : `${total - completed} ahead`}
            </Text>
          </View>
        </Card>
      </View>

      {/* Today's roster — avatars in time order. Tapping an avatar deep-
          links to the student. The same `AvatarLg` primitive the Caseload
          rows use, so a teacher recognizes the row→avatar→tile chain. */}
      <View style={{ gap: space.sm }}>
        <Text
          variant="label"
          color={colors.textMuted}
          style={{ textTransform: "uppercase" }}
        >
          Today's roster · in time order
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: space.md, paddingRight: space.lg }}
        >
          {schedule.map((b) => {
            const s = studentById.get(b.studentId);
            if (!s) return null;
            const isCurrent = current?.studentId === s.id;
            return (
              <Pressable
                key={b.studentId}
                onPress={() => goToStudent(s.id, s.preferredName ?? s.legalName)}
                style={{ alignItems: "center", gap: 4, width: 64 }}
                testID={`today.roster.${s.id}`}
              >
                <View>
                  <AvatarLg
                    name={b.studentName}
                    size={56}
                    tone={isCurrent ? "default" : "muted"}
                  />
                  {b.stale ? (
                    <View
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
                <Text variant="micro" color={colors.textMuted}>
                  {formatHM(b.startMin)}
                </Text>
                <Text variant="caption" numberOfLines={1} style={{ maxWidth: 64 }}>
                  {firstWord(b.studentName)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Stale alerts — only shown when there are any. The same warning
          color as the stale stat tile + per-row dot in Caseload. */}
      {staleStudents.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text
              variant="label"
              color={colors.warning}
              style={{ textTransform: "uppercase" }}
            >
              Needs attention · {staleStudents.length}
            </Text>
          </View>
          {staleStudents.slice(0, 3).map((s) => (
            <Card
              key={s.id}
              onPress={() => goToStudent(s.id, s.preferredName ?? s.legalName)}
              testID={`today.stale.${s.id}`}
              footer={staleSubline(s)}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: space.md,
                  paddingRight: space.lg,
                }}
              >
                <AvatarLg name={s.preferredName ?? s.legalName} size={40} tone="muted" />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong">
                    {s.preferredName ?? s.legalName}
                  </Text>
                </View>
              </View>
            </Card>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

function NowCard({
  current,
  currentBlock,
  next,
  nextBlock,
  nowMin,
  onCapture,
  testID,
}: {
  current: CaseloadStudent | null;
  currentBlock: { startMin: number; endMin: number } | null;
  next: CaseloadStudent | null;
  nextBlock: { startMin: number } | null;
  nowMin: number;
  onCapture: (s: CaseloadStudent) => void;
  testID?: string;
}) {
  const { colors, space } = useTheme();
  const beforeDay = !current && next && nextBlock && nextBlock.startMin > nowMin;
  const afterDay = !current && !next;

  if (current && currentBlock) {
    const minLeft = Math.max(0, currentBlock.endMin - nowMin);
    const name = current.preferredName ?? current.legalName;
    return (
      <Card
        onPress={() => onCapture(current)}
        accent
        testID={testID}
        footer={`${formatHM(currentBlock.startMin)} – ${formatHM(currentBlock.endMin)} · ${minLeft}m left`}
      >
        <View
          style={{
            flexDirection: "row",
            gap: space.md,
            alignItems: "center",
            paddingRight: space.lg,
          }}
        >
          <AvatarLg name={name} size={56} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="micro" color={colors.success} style={{ textTransform: "uppercase" }}>
              In session
            </Text>
            <Text variant="title" numberOfLines={1}>
              {name}
            </Text>
          </View>
        </View>
      </Card>
    );
  }

  if (next && nextBlock) {
    const minTo = nextBlock.startMin - nowMin;
    const name = next.preferredName ?? next.legalName;
    return (
      <Card
        onPress={() => onCapture(next)}
        testID={testID}
        footer={`${formatHM(nextBlock.startMin)} · in ${minTo}m`}
      >
        <View
          style={{
            flexDirection: "row",
            gap: space.md,
            alignItems: "center",
            paddingRight: space.lg,
          }}
        >
          <AvatarLg name={name} size={56} tone="muted" />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="micro" color={colors.textMuted} style={{ textTransform: "uppercase" }}>
              {beforeDay ? "Day starts" : "Next up"}
            </Text>
            <Text variant="title" numberOfLines={1}>
              {name}
            </Text>
          </View>
        </View>
      </Card>
    );
  }

  return (
    <Card testID={testID}>
      <View style={{ gap: 4 }}>
        <Text variant="bodyStrong">
          {afterDay ? "All scheduled sessions complete" : "Open day"}
        </Text>
        <Text variant="caption" color={colors.textMuted}>
          {afterDay
            ? "Tap any student in the roster to log a make-up session."
            : "No sessions on the schedule yet."}
        </Text>
      </View>
    </Card>
  );
}

function staleSubline(s: CaseloadStudent): string {
  if (!s.lastLoggedAt) return "Never logged";
  const ms = Date.now() - new Date(s.lastLoggedAt.replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00")).getTime();
  if (Number.isNaN(ms)) return "Last log unknown";
  const days = Math.floor(ms / (24 * 60 * 60 * 1000));
  return `Last logged ${days}d ago`;
}

function greeting(d: Date): string {
  const h = d.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function weekday(d: Date): string {
  return d.toLocaleDateString(undefined, { weekday: "long" });
}

function initialsFor(name: string): string {
  return (name || "?")
    .trim()
    .split(/\s+/)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .filter(Boolean)
    .slice(0, 2)
    .join("");
}

function firstWord(name: string): string {
  return name.split(/\s+/)[0] ?? name;
}
