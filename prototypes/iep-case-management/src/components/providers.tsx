"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getQueryClient } from "@/lib/query-client";
import { VizModal, VizProvider } from "@/components/viz";
import { DevClockProvider } from "@/components/clock/DevClockProvider";

export function Providers({
  children,
  initialClockOverrideMs,
}: {
  children: React.ReactNode;
  initialClockOverrideMs?: number | null;
}) {
  const queryClient = getQueryClient();
  return (
    <QueryClientProvider client={queryClient}>
      <DevClockProvider initialOverrideMs={initialClockOverrideMs ?? null}>
        <TooltipProvider>
          <VizProvider>
            {children}
            <VizModal />
          </VizProvider>
        </TooltipProvider>
        {process.env.NODE_ENV !== "production" && (
          <ReactQueryDevtools initialIsOpen={false} />
        )}
      </DevClockProvider>
    </QueryClientProvider>
  );
}
