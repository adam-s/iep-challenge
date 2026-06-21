import type { ReactNode } from "react";
import { FamilyShell } from "@/components/shell/family-shell";

export default function FamilyGroupLayout({ children }: { children: ReactNode }) {
  return <FamilyShell>{children}</FamilyShell>;
}
