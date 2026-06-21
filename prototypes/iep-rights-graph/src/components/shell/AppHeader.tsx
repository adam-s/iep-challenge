import {
  PersonaSwitcher,
  type PersonaOption,
} from "@/components/shell/PersonaSwitcher";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import type { ActingPersona } from "@/types/graph";

export function AppHeader({
  persona,
  options,
}: {
  persona: ActingPersona;
  options: PersonaOption[];
}) {
  return (
    <header className="flex h-14 items-center gap-3 border-b bg-background px-4">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="h-6" />
      <h1 className="text-sm font-semibold">IEP Rights Graph</h1>
      <div className="ml-auto">
        <PersonaSwitcher
          current={{
            personId: persona.personId,
            displayName: persona.displayName,
            kind: persona.kind,
          }}
          options={options}
        />
      </div>
    </header>
  );
}
