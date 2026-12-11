"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

const TYPE_MS = 55; // per character, plus a little jitter
const DELETE_MS = 22;
const HOLD_MS = 2400; // full line stays up before it is typed again
const RESTART_MS = 450;

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeToMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * Types the tagline out, holds it, backspaces and types it again, forever.
 * The full line sits underneath, invisible, so the box never changes size
 * and nothing next to it moves. Screen readers get the whole line once;
 * with reduced motion it is simply shown.
 */
export function TypingTagline({ text, className = "" }: { text: string; className?: string }) {
  const reduced = useSyncExternalStore(
    subscribeToMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (reduced) return;
    let count = 0;
    let typing = true;
    let timer = 0;

    function tick() {
      if (typing) {
        count += 1;
        setShown(count);
        if (count >= text.length) {
          typing = false;
          timer = window.setTimeout(tick, HOLD_MS);
        } else {
          timer = window.setTimeout(tick, TYPE_MS + Math.random() * 45);
        }
      } else {
        count -= 1;
        setShown(count);
        if (count <= 0) {
          typing = true;
          timer = window.setTimeout(tick, RESTART_MS);
        } else {
          timer = window.setTimeout(tick, DELETE_MS);
        }
      }
    }

    timer = window.setTimeout(tick, 500);
    return () => window.clearTimeout(timer);
  }, [reduced, text]);

  const visible = reduced ? text : text.slice(0, shown);

  return (
    <p className={`grid ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="invisible col-start-1 row-start-1">
        {text}
      </span>
      <span aria-hidden="true" className="col-start-1 row-start-1 text-center lg:text-left">
        {visible}
        <span className="type-caret ml-0.5 inline-block h-[0.95em] w-[2px] translate-y-[0.12em] bg-accent-400" />
      </span>
    </p>
  );
}
