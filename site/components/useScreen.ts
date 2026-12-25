import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { animationsOff } from "../season/load.ts";

const listen = (changed: () => void) => {
  addEventListener("resize", changed);
  return () => removeEventListener("resize", changed);
};

// Reads something from the window, and again whenever its size changes.
export const useScreen = <T extends number | boolean>(read: () => T, onServer: T): T => useSyncExternalStore(listen, read, () => onServer);

// Below this width the page shows one part at a time. The same width is "room" in globals.css.
export const isCompact = () => !matchMedia("(min-width: 75rem)").matches;

// The width of whatever the ref is put on. It is 0 while that is hidden.
export function useWidth() {
  const box = useRef<HTMLDivElement>(null), [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const watcher = new ResizeObserver(([{ contentRect }]) => setWidth(Math.round(contentRect.width)));
    watcher.observe(box.current!);
    return () => watcher.disconnect();
  }, []);
  return [box, width] as const;
}

export const glide = (): ScrollBehavior => (animationsOff() ? "auto" : "smooth");
export const glideTop = () => scrollTo({ top: 0, behavior: glide() });
