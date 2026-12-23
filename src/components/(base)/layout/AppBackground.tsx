"use client";

import { AppHexagonBackdrop } from "@/components/(base)/layout/AppHexagonBackdrop";

export function AppBackground() {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 bg-background"
      aria-hidden
    >
      <AppHexagonBackdrop />
    </div>
  );
}
