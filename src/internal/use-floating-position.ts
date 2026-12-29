import { autoUpdate, flip, offset, shift, size, useFloating } from "@floating-ui/react-dom";
import type { Placement } from "@floating-ui/react-dom";

export type FloatingPlacement = Placement;

const GAP = 8;
const SCREEN_PADDING = 8;

/**
 * Positions a floating element next to a reference element. It flips and shifts
 * to stay on screen, follows the reference while open, and never grows taller
 * than the space available.
 */
export function useFloatingPosition(open: boolean, placement: FloatingPlacement) {
  const { refs, floatingStyles } = useFloating({
    open,
    placement,
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(GAP),
      flip({ padding: SCREEN_PADDING }),
      shift({ padding: SCREEN_PADDING }),
      size({
        padding: SCREEN_PADDING,
        apply({ availableHeight, elements }) {
          elements.floating.style.maxHeight = `${Math.max(0, availableHeight)}px`;
        },
      }),
    ],
  });

  return {
    setReference: refs.setReference,
    setFloating: refs.setFloating,
    floatingStyles,
  };
}
