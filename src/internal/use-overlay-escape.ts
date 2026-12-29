import { useEffect, useRef } from "react";

type EscapeHandler = () => void;

// Open overlays, topmost last.
const openOverlays: EscapeHandler[] = [];

// One shared listener, so that a single key press can only reach one overlay.
function handleKeyDown(event: KeyboardEvent) {
  // Something inside the overlay, such as an open dropdown, already used this key press.
  if (event.defaultPrevented) return;
  if (event.key === "Escape") openOverlays[openOverlays.length - 1]?.();
}

/**
 * Closes the topmost open overlay on Escape. An overlay with `closeOnEsc` off
 * still counts as topmost, so Escape doesn't close the ones underneath it.
 */
export function useOverlayEscape(open: boolean, closeOnEsc: boolean, onClose: () => void) {
  // Kept in a ref so that a new `onClose` doesn't change the overlay's position.
  const onEscape = useRef<EscapeHandler>(() => {});
  useEffect(() => {
    onEscape.current = () => {
      if (closeOnEsc) onClose();
    };
  });

  useEffect(() => {
    if (!open) return;
    const handler = () => onEscape.current();
    if (openOverlays.length === 0) document.addEventListener("keydown", handleKeyDown);
    openOverlays.push(handler);
    return () => {
      openOverlays.splice(openOverlays.indexOf(handler), 1);
      if (openOverlays.length === 0) document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);
}
