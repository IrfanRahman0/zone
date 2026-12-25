import { useLayoutEffect, useRef } from "react";
import { moveText } from "./motion.ts";

// Big text that moves. Screen readers get the plain words, and the moving copy is hidden from them.
export function MovingText({ text, written = false }: { text: string; written?: boolean }) {
  const node = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => moveText(node.current!, text, written), [text, written]);

  let at = 0; // a changed letter is a new element, so its flash starts again
  return (
    <>
      <span className="sr-only">{text}</span>
      <span ref={node} aria-hidden="true">
        {text.split(" ").map((word, w) => [
          w > 0 && " ",
          <span key={w} className="word">{[...word].map((letter) => <span key={`${at++} ${letter}`}>{letter}</span>)}</span>,
        ])}
      </span>
    </>
  );
}
