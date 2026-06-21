// Navigation IA:
//
// RootStack
//   ├── Main (BottomTabs)
//   │     ├── CaptureTab  → Stack[CaptureRoot]
//   │     ├── CaseloadTab → Stack[Students, StudentDetail]
//   │     └── SettingsTab → Stack[Settings]
//   └── Capture           → modal-style push from any tab
//
// Capture lives at the root level so taps from CaptureRoot AND from
// StudentDetail open the SAME instance, and so it covers the tab bar.

import type { NavigatorScreenParams } from "@react-navigation/native";

export type CaptureTabParamList = {
  CaptureRoot: undefined;
};

export type CaseloadTabParamList = {
  Students: undefined;
  StudentDetail: { studentId: string; studentName: string };
};

export type SettingsTabParamList = {
  Settings: undefined;
};

export type MainTabParamList = {
  CaptureTab: NavigatorScreenParams<CaptureTabParamList>;
  CaseloadTab: NavigatorScreenParams<CaseloadTabParamList>;
  SettingsTab: NavigatorScreenParams<SettingsTabParamList>;
};

export type RootStackParamList = {
  Main: NavigatorScreenParams<MainTabParamList>;
  Capture: { studentId: string; studentName: string; goalId: string };
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface RootParamList extends RootStackParamList {}
  }
}
