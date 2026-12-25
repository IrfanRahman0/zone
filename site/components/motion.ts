import { animationsOff } from "../season/load.ts";

// Moving text. Each line is written in once. After that, a red-to-blue wave runs through
// the lines on screen while the page scrolls, and finishes when the scrolling stops.
const red = 5, blue = 7, tail = red + blue; // the wave's length, in letters
type Line = { text: string; letters: HTMLElement[]; at: number; shown: boolean; visible: boolean };
const lines = new Map<Element, Line>();

// Call this when a line has new text. "written" lines are readable from the start.
export function moveText(node: HTMLElement, text: string, written: boolean): void {
  const before = lines.get(node);
  if (before?.text === text || animationsOff()) return;
  const letters = [...node.querySelectorAll<HTMLElement>(".word > span")];
  // A small change, such as the next round number, only flashes the new letters.
  const similar = !!before && before.text.split(" ").length === text.split(" ").length, small = similar && before.shown;
  const line = { text, letters, at: small ? letters.length + tail : similar ? before.at : 0, shown: small || written, visible: before?.visible ?? false };
  lines.set(node, line);
  if (small) {
    const same = (i: number) => before.text[i] === text[i], places = [...text].flatMap((letter, i) => (letter === " " ? [] : [i]));
    letters.forEach((letter, i) => { letter.className = same(places[i]) ? "" : "new"; });
  } else paint(line);
  watch(node);
  wake();
}

function paint({ letters, at, shown }: Line): void {
  letters.forEach((letter, i) => {
    const behind = at - i;
    const name = behind <= 0 ? (shown ? "" : "wait") : behind < red ? "red" : behind < tail ? "blue" : "";
    if (letter.className !== name) letter.className = name;
  });
}

// Made when it is first needed, because the page is also built where there is no screen.
let watcher: IntersectionObserver | undefined;
let lastScroll = -1e9, lastFrame = 0, running = false;

function watch(node: Element): void {
  if (!watcher) {
    watcher = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        const line = lines.get(target);
        if (!line) continue;
        line.visible = isIntersecting;
        if (!isIntersecting) { line.shown ||= line.at > 0; line.at = 0; paint(line); }
      }
      wake();
    });
    addEventListener("scroll", () => { lastScroll = performance.now(); wake(); }, { passive: true });
  }
  watcher.observe(node);
}

function wake(): void {
  if (running) return;
  running = true;
  lastFrame = performance.now();
  requestAnimationFrame(frame);
}

function frame(now: number): void {
  const seconds = Math.min(0.05, Math.max(0, now - lastFrame) / 1000), scrolling = now - lastScroll < 200;
  lastFrame = now;
  let busy = scrolling;
  for (const [node, line] of lines) {
    if (!node.isConnected) { lines.delete(node); watcher?.unobserve(node); continue; }
    if (!line.visible) continue;
    const end = line.letters.length + tail;
    if (line.at >= end) {
      line.shown = true;
      if (!scrolling) continue;
      line.at = 0; // still scrolling: send another wave
    }
    line.at += seconds * Math.max(45, end / 1.1);
    paint(line);
    busy = true;
  }
  running = busy;
  if (busy) requestAnimationFrame(frame);
}
