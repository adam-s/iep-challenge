import BottomSheetGorhom, {
  BottomSheetBackdrop,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import { forwardRef, useCallback, useImperativeHandle, useMemo, useRef } from "react";
import { View } from "react-native";
import { useTheme } from "../theme";
import { Text } from "./Text";

// Bottom sheet wrapper around @gorhom/bottom-sheet. Used for `?` reference
// content next to capture controls — the desktop's Reference column on a
// phone, but only on demand. Half-sheet pattern (50% then up to 80%); for
// content that fills the screen (ABC, IntervalRecorder), use a stack-pushed
// modal screen instead.
//
// Imperative API: `ref.current?.open()` and `ref.current?.close()`. Auto-
// closes on backdrop tap or downward swipe.

export type BottomSheetHandle = {
  open: () => void;
  close: () => void;
};

export const BottomSheet = forwardRef<
  BottomSheetHandle,
  {
    title?: string;
    children: React.ReactNode;
    snapPoints?: (string | number)[];
    testID?: string;
  }
>(function BottomSheet({ title, children, snapPoints, testID }, ref) {
  const sheetRef = useRef<BottomSheetGorhom>(null);
  const { colors, space, radius } = useTheme();

  const points = useMemo(() => snapPoints ?? ["50%", "85%"], [snapPoints]);

  useImperativeHandle(
    ref,
    () => ({
      open: () => sheetRef.current?.expand(),
      close: () => sheetRef.current?.close(),
    }),
    [],
  );

  const renderBackdrop = useCallback(
    (p: React.ComponentProps<typeof BottomSheetBackdrop>) => (
      <BottomSheetBackdrop
        {...p}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        pressBehavior="close"
      />
    ),
    [],
  );

  return (
    <BottomSheetGorhom
      ref={sheetRef}
      index={-1}
      snapPoints={points}
      enablePanDownToClose
      backdropComponent={renderBackdrop}
      backgroundStyle={{
        backgroundColor: colors.bgElevated,
        borderTopLeftRadius: radius.xl,
        borderTopRightRadius: radius.xl,
      }}
      handleIndicatorStyle={{ backgroundColor: colors.borderStrong }}
    >
      <BottomSheetScrollView
        style={{ backgroundColor: colors.bgElevated }}
        contentContainerStyle={{
          padding: space.lg,
          paddingBottom: space.xxxl,
          gap: space.md,
          backgroundColor: colors.bgElevated,
        }}
        testID={testID}
      >
        {title ? (
          <View style={{ marginBottom: space.sm }}>
            <Text variant="title" color={colors.text}>
              {title}
            </Text>
          </View>
        ) : null}
        {children}
      </BottomSheetScrollView>
    </BottomSheetGorhom>
  );
});
