"use client";

import { useSyncExternalStore } from "react";

import { Particles } from "@/components/ui/particles";

const subscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

export function AppBackground() {
  const mounted = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 bg-black"
      aria-hidden
    >
      {mounted ? (
        <Particles
          className="absolute inset-0"
          quantity={120}
          ease={80}
          color="#ffffff"
          refresh
        />
      ) : null}
    </div>
  );
}
