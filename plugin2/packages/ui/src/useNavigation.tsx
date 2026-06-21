"use client";

import { useRouter } from "next/navigation";

export interface Navigation {
  push(href: string): void;
  replace(href: string): void;
  refresh(): void;
  back(): void;
}

export function useNavigation(): Navigation {
  const router = useRouter();
  return {
    push: (href) => router.push(href),
    replace: (href) => router.replace(href),
    refresh: () => router.refresh(),
    back: () => router.back(),
  };
}
