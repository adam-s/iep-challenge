import { ScrollView, View } from "react-native";
import Constants from "expo-constants";
import { useFlushOfflineQueue, useOfflineQueue } from "../api/endpoints";
import { Button, Card, Text } from "../design/primitives";
import { useTheme } from "../design/theme";

// Settings stub. Phase 5 fills out provider profile + haptics/audio toggles.
// Phase 2 ships: offline queue status + manual sync trigger + version line —
// the parts that depend on the offline queue we built in Phase 0.

export function SettingsScreen() {
  const { colors, space } = useTheme();
  const queue = useOfflineQueue();
  const flush = useFlushOfflineQueue();

  return (
    <ScrollView
      testID="settings.screen"
      contentContainerStyle={{
        padding: space.lg,
        gap: space.lg,
        paddingBottom: space.xxxl,
      }}
    >
      <Text variant="display">Settings</Text>

      <View style={{ gap: space.sm }}>
        <Text
          variant="label"
          color={colors.textMuted}
          style={{ textTransform: "uppercase" }}
        >
          Sync
        </Text>
        <Card>
          <View style={{ gap: space.sm }}>
            <Text variant="bodyStrong">
              {queue.items.length === 0
                ? "All saves synced"
                : `${queue.items.length} pending save${queue.items.length === 1 ? "" : "s"}`}
            </Text>
            <Text variant="caption" color={colors.textMuted}>
              {queue.draining
                ? "Syncing now…"
                : queue.items.length === 0
                  ? "Saves queue here when offline. They flush automatically when connectivity returns."
                  : "Tap below to retry the queued saves now."}
            </Text>
            {queue.items.length > 0 ? (
              <Button
                label="Sync now"
                variant="secondary"
                size="md"
                onPress={() => void flush()}
                disabled={queue.draining}
                haptic="selection"
                testID="settings.sync-now"
              />
            ) : null}
          </View>
        </Card>
      </View>

      <View style={{ gap: space.sm }}>
        <Text
          variant="label"
          color={colors.textMuted}
          style={{ textTransform: "uppercase" }}
        >
          About
        </Text>
        <Card>
          <View style={{ gap: 4 }}>
            <Text variant="bodyStrong">iep-capture-mobile</Text>
            <Text variant="caption" color={colors.textMuted}>
              v{Constants.expoConfig?.version ?? "0.0.0"}
            </Text>
          </View>
        </Card>
      </View>
    </ScrollView>
  );
}
