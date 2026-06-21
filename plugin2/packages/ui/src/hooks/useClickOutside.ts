"use client";

import { useEffect, type RefObject } from "react";

export function useClickOutside(
  ref: RefObject<HTMLElement | null>,
  onOutside: () => void,
): void {
  useEffect(() => {
    function onDocClick(e: MouseEvent): void {
      if (
        ref.current !== null &&
        e.target instanceof Node &&
        !ref.current.contains(e.target)
      ) {
        onOutside();
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [ref, onOutside]);
}
