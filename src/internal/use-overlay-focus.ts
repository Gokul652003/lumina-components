import { useEffect, useRef } from "react";
import type { RefObject } from "react";

/**
 * Focus behaviour for overlays, on top of Radix's FocusScope (which does the trapping).
 *
 * Returns focus to whatever had it before the overlay opened, as soon as `open`
 * becomes false. FocusScope only restores on unmount, which for animated
 * overlays is after the close transition, or never if transitions are disabled.
 *
 * The overlay must mount its content in a later render than the one that sets
 * `open`, so that an `autoFocus` child can't be mistaken for the trigger.
 */
export function useOverlayFocus(open: boolean, contentRef: RefObject<HTMLElement | null>) {
  const focusAttempts = useRef<EventTarget[]>([]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    // Already mounted means reopened mid-close, when FocusScope won't autofocus.
    contentRef.current?.focus({ preventScroll: true });

    // An overlay underneath takes focus back from our `autoFocus` child, because
    // its trap is only paused once our scope mounts. It does so on `focusout`,
    // before the child gets any event, so note the target here to focus it again.
    focusAttempts.current = [];
    const recordAttempt = (event: FocusEvent) => {
      const target = event.type === "focusout" ? event.relatedTarget : event.target;
      if (target && !contentRef.current) focusAttempts.current.push(target);
    };
    document.addEventListener("focusin", recordAttempt, true);
    document.addEventListener("focusout", recordAttempt, true);

    return () => {
      document.removeEventListener("focusin", recordAttempt, true);
      document.removeEventListener("focusout", recordAttempt, true);
      previous?.focus({ preventScroll: true });
    };
  }, [open, contentRef]);

  return {
    onMountAutoFocus: (event: Event) => {
      const child = focusAttempts.current.filter((el) => contentRef.current?.contains(el as Node)).pop();
      if (!child) return;
      event.preventDefault();
      (child as HTMLElement).focus({ preventScroll: true });
    },
    // Focus was already restored when `open` became false.
    onUnmountAutoFocus: (event: Event) => event.preventDefault(),
  };
}
