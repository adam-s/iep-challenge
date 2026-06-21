import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Text } from "../../design/primitives";
import { useTheme } from "../../design/theme";
import { ABC_FIELD_DEFINITIONS } from "../../lib/definitions";
import type { AbcRecord } from "../../lib/types";

// Full-screen modal for ABC + behavior function. Behavior-domain goals only.
//
// Texas A-B-C form has 4 prose fields plus a hypothesized behavior function;
// at iPhone-SE width these don't fit a half-sheet, so we use a stack-style
// modal with the keyboard-aware scroll view.
//
// On save, the parent reducer receives the validated record + behavior
// function; the modal then closes.

const FIELDS = [
  { key: "antecedent" as const, def: ABC_FIELD_DEFINITIONS.antecedent },
  { key: "behavior" as const, def: ABC_FIELD_DEFINITIONS.behavior },
  { key: "consequence" as const, def: ABC_FIELD_DEFINITIONS.consequence },
  { key: "effect" as const, def: ABC_FIELD_DEFINITIONS.effect },
];

export function AbcModal({
  visible,
  initial,
  initialBehaviorFunction,
  onSave,
  onCancel,
}: {
  visible: boolean;
  initial: AbcRecord | null;
  initialBehaviorFunction: string;
  onSave: (abc: AbcRecord, behaviorFunction: string) => void;
  onCancel: () => void;
}) {
  const { colors, space, radius, fontFamily } = useTheme();
  const [draft, setDraft] = useState<AbcRecord>(
    initial ?? { antecedent: "", behavior: "", consequence: "", effect: "" },
  );
  const [behaviorFunction, setBehaviorFunction] = useState(initialBehaviorFunction);

  // Reset to caller's initial state every time the modal opens — we don't
  // want a draft from a prior session leaking into a new one.
  useEffect(() => {
    if (visible) {
      setDraft(
        initial ?? { antecedent: "", behavior: "", consequence: "", effect: "" },
      );
      setBehaviorFunction(initialBehaviorFunction);
    }
  }, [visible, initial, initialBehaviorFunction]);

  const canSave =
    draft.antecedent.trim() &&
    draft.behavior.trim() &&
    draft.consequence.trim() &&
    draft.effect.trim();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onCancel}
    >
      <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.bg }}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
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
            <Pressable onPress={onCancel} testID="capture.abc-modal.cancel">
              <Text variant="bodyStrong" color={colors.textMuted}>
                Cancel
              </Text>
            </Pressable>
            <Text variant="title">A-B-C</Text>
            <View style={{ width: 60 }} />
          </View>

          <ScrollView
            testID="capture.abc-modal"
            contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxxl }}
            keyboardShouldPersistTaps="handled"
          >
            <Text variant="caption" color={colors.textMuted}>
              Texas A-B-C form. Effect is required — it's load-bearing for FBA review.
            </Text>

            {FIELDS.map(({ key, def }) => (
              <View key={key} style={{ gap: space.xs }}>
                <Text
                  variant="label"
                  color={colors.textMuted}
                  style={{ textTransform: "uppercase" }}
                >
                  {def.term}
                </Text>
                <Text variant="caption" color={colors.textMuted}>
                  {def.short}
                </Text>
                <TextInput
                  value={draft[key]}
                  onChangeText={(v) => setDraft({ ...draft, [key]: v })}
                  multiline
                  placeholder={def.short}
                  placeholderTextColor={colors.textSubtle}
                  testID={`capture.abc-modal.${key}`}
                  style={{
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                    padding: space.md,
                    minHeight: 88,
                    backgroundColor: colors.bgElevated,
                    fontFamily: fontFamily.regular,
                    fontSize: 15,
                    color: colors.text,
                    textAlignVertical: "top",
                  }}
                />
              </View>
            ))}

            <View style={{ gap: space.xs }}>
              <Text
                variant="label"
                color={colors.textMuted}
                style={{ textTransform: "uppercase" }}
              >
                Hypothesized function
              </Text>
              <Text variant="caption" color={colors.textMuted}>
                Optional. Free text — Texas's Competing Pathways tool requires
                a function attribution but doesn't publish a fixed vocabulary.
              </Text>
              <TextInput
                value={behaviorFunction}
                onChangeText={setBehaviorFunction}
                placeholder="e.g. attention-seeking, sensory, escape"
                placeholderTextColor={colors.textSubtle}
                testID="capture.abc-modal.behavior-function"
                style={{
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  padding: space.md,
                  minHeight: 44,
                  backgroundColor: colors.bgElevated,
                  fontFamily: fontFamily.regular,
                  fontSize: 15,
                  color: colors.text,
                }}
              />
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
              label="Save A-B-C"
              size="lg"
              fullWidth
              haptic="impact"
              disabled={!canSave}
              onPress={() => onSave(draft, behaviorFunction.trim())}
            />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}
