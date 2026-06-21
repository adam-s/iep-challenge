import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppHeader } from "@/components/shell/AppHeader";
import { AppSidebar } from "@/components/shell/AppSidebar";
import {
  getActingPersona,
  listPersonaOptions,
} from "@/lib/rights/persona";

export async function Shell({ children }: { children: React.ReactNode }) {
  let persona;
  let options;
  try {
    [persona, options] = await Promise.all([
      getActingPersona(),
      listPersonaOptions(),
    ]);
  } catch (err) {
    // DB not ready (or seed empty) — render a friendly setup banner.
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-sm">
        <p className="font-semibold">Database is not ready.</p>
        <pre className="max-w-xl whitespace-pre-wrap rounded border bg-muted p-3 text-xs text-muted-foreground">
          {(err as Error).message}
        </pre>
        <p className="text-muted-foreground">
          Run <code className="font-mono">createdb iep_ard_lifecycle</code>, then{" "}
          <code className="font-mono">npm run db:migrate &amp;&amp; npm run db:seed</code>.
        </p>
      </div>
    );
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <AppHeader persona={persona} options={options} />
        <div className="flex flex-1 flex-col">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
