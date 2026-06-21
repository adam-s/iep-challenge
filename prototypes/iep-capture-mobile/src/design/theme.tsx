import { createContext, useContext, type ReactNode } from "react";
import { colors, space, radius, typography, fontFamily, shadow } from "./tokens";

const value = { colors, space, radius, typography, fontFamily, shadow };
type ThemeValue = typeof value;

const ThemeContext = createContext<ThemeValue>(value);

export function ThemeProvider({ children }: { children: ReactNode }) {
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
