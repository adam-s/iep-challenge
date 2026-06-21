import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { TabIcon, type TabIconName } from "../design/primitives";
import { useTheme } from "../design/theme";
import { CaptureRootScreen } from "../screens/CaptureRootScreen";
import { CaptureScreen } from "../screens/CaptureScreen";
import { SettingsScreen } from "../screens/SettingsScreen";
import { StudentDetailScreen } from "../screens/StudentDetailScreen";
import { StudentsScreen } from "../screens/StudentsScreen";
import type {
  CaptureTabParamList,
  CaseloadTabParamList,
  MainTabParamList,
  RootStackParamList,
  SettingsTabParamList,
} from "./types";

// IA per types.ts: a root stack that contains a bottom-tab navigator + a
// modal-style Capture route. Each tab is its own stack so back navigation
// stays within-tab.

// Curried renderer so each tab can pass a literal name and React Navigation
// gives us the active color + size. Kept outside MainTabs to avoid creating
// a new function identity per render (which would re-mount the icon).
const tabIconRenderer =
  (name: TabIconName) =>
  ({ color, size }: { color: string; size: number }) =>
    <TabIcon name={name} color={color} size={size} />;

const RootStack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator<MainTabParamList>();
const CaptureStack = createNativeStackNavigator<CaptureTabParamList>();
const CaseloadStack = createNativeStackNavigator<CaseloadTabParamList>();
const SettingsStack = createNativeStackNavigator<SettingsTabParamList>();

function CaptureTabStack() {
  const { colors, fontFamily } = useTheme();
  return (
    <CaptureStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTitleStyle: { fontFamily: fontFamily.semibold, color: colors.text },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <CaptureStack.Screen
        name="CaptureRoot"
        component={CaptureRootScreen}
        options={{ title: "Capture" }}
      />
    </CaptureStack.Navigator>
  );
}

function CaseloadTabStack() {
  const { colors, fontFamily } = useTheme();
  return (
    <CaseloadStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTitleStyle: { fontFamily: fontFamily.semibold, color: colors.text },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
        animation: "slide_from_right",
      }}
    >
      <CaseloadStack.Screen
        name="Students"
        component={StudentsScreen}
        options={{ title: "Caseload" }}
      />
      <CaseloadStack.Screen
        name="StudentDetail"
        component={StudentDetailScreen}
        options={({ route }) => ({ title: route.params.studentName })}
      />
    </CaseloadStack.Navigator>
  );
}

function SettingsTabStack() {
  const { colors, fontFamily } = useTheme();
  return (
    <SettingsStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTitleStyle: { fontFamily: fontFamily.semibold, color: colors.text },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <SettingsStack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ title: "Settings" }}
      />
    </SettingsStack.Navigator>
  );
}

function MainTabs() {
  const { colors, fontFamily } = useTheme();
  return (
    <Tabs.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textSubtle,
        tabBarStyle: {
          backgroundColor: colors.bgElevated,
          borderTopColor: colors.border,
        },
        tabBarLabelStyle: { fontFamily: fontFamily.medium, fontSize: 11 },
      }}
    >
      <Tabs.Screen
        name="CaptureTab"
        component={CaptureTabStack}
        options={{
          title: "Capture",
          tabBarIcon: tabIconRenderer("today"),
        }}
      />
      <Tabs.Screen
        name="CaseloadTab"
        component={CaseloadTabStack}
        options={{
          title: "Caseload",
          tabBarIcon: tabIconRenderer("caseload"),
        }}
      />
      <Tabs.Screen
        name="SettingsTab"
        component={SettingsTabStack}
        options={{
          title: "Settings",
          tabBarIcon: tabIconRenderer("settings"),
        }}
      />
    </Tabs.Navigator>
  );
}

export function RootNavigator() {
  const { colors, fontFamily } = useTheme();
  return (
    <RootStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTitleStyle: { fontFamily: fontFamily.semibold, color: colors.text },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <RootStack.Screen
        name="Main"
        component={MainTabs}
        options={{ headerShown: false }}
      />
      <RootStack.Screen
        name="Capture"
        component={CaptureScreen}
        options={({ route }) => ({
          title: route.params.studentName,
          presentation: "modal",
          animation: "slide_from_bottom",
        })}
      />
    </RootStack.Navigator>
  );
}
