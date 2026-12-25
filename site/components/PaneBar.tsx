import { useEffect, useState } from "react";

const panes = ["table", "visual", "changes"] as const;
export type Pane = (typeof panes)[number];

// Scrolling down makes the bar small, and scrolling up or reaching the top brings it back.
function useSmall() {
  const [small, setSmall] = useState(false);
  useEffect(() => {
    // A phone can bounce past both ends of the page, which is not the visitor changing direction.
    const place = () => Math.max(0, Math.min(scrollY, document.documentElement.scrollHeight - innerHeight));
    let last = place();
    const scrolled = () => {
      const now = place();
      if (now >= 40 && Math.abs(now - last) < 8) return;
      setSmall(now >= 40 && now > last);
      last = now;
    };
    addEventListener("scroll", scrolled, { passive: true });
    return () => removeEventListener("scroll", scrolled);
  }, []);
  return [small, setSmall] as const;
}

// Chooses which part of the page a phone or tablet shows. While small it holds only the current part, and a tap opens it again.
export function PaneBar({ pane, onOpen }: { pane: Pane; onOpen: (pane: Pane) => void }) {
  const [small, setSmall] = useSmall();
  return (
    <nav aria-label="Parts of the page" style={{ gridTemplateColumns: panes.map((part) => (small && part !== pane ? "0fr" : "1fr")).join(" ") }}
      className={`fixed z-50 grid border-ink bg-paper transition-all duration-300 ease-out room:hidden ${small
        ? "inset-x-[calc(50%-4.5rem)] bottom-[calc(.875rem+env(safe-area-inset-bottom))]"
        : "inset-x-0 bottom-0 border-t-2 pb-[env(safe-area-inset-bottom)]"}`}>
      {panes.map((part) => (
        <button key={part} type="button" aria-pressed={part === pane} aria-expanded={small && part === pane ? false : undefined}
          onClick={() => (small ? setSmall(false) : onOpen(part))}
          className={`min-w-0 overflow-hidden font-semibold capitalize transition-all duration-300 ease-out aria-pressed:bg-ink aria-pressed:text-mist ${small ? "min-h-11" : "min-h-14.5"} ${small && part !== pane ? "invisible opacity-0" : ""}`}>{part}</button>
      ))}
    </nav>
  );
}
