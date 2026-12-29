import React from "react";
import { createPortal } from "react-dom";
import { FocusScope } from "@radix-ui/react-focus-scope";
import { useFloatingPosition } from "../../internal/use-floating-position";
import type { FloatingPlacement } from "../../internal/use-floating-position";
import { useOverlayEscape } from "../../internal/use-overlay-escape";
import { useOverlayFocus } from "../../internal/use-overlay-focus";
import styles from "./popover.module.scss";

export type PopoverPlacement = FloatingPlacement;

type TriggerProps = React.AriaAttributes & {
  id?: string;
  onClick?: React.MouseEventHandler<HTMLElement>;
};

export interface PopoverProps {
  /** A single button-like element. A component has to pass its props on to the DOM element. */
  trigger: React.ReactElement;
  children?: React.ReactNode;
  title?: React.ReactNode;
  /** Names the popover when there is no `title`. Defaults to the trigger's name. */
  "aria-label"?: string;
  placement?: PopoverPlacement;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  style?: React.CSSProperties;
}

export const Popover: React.FC<PopoverProps> = ({
  trigger,
  children,
  title,
  "aria-label": ariaLabel,
  placement = "bottom",
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  className,
  style,
}) => {
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen);
  const open = openProp ?? internalOpen;
  // Content mounts one render after `open`, which useOverlayFocus relies on.
  const [mounted, setMounted] = React.useState(false);

  const triggerWrapperRef = React.useRef<HTMLSpanElement>(null);
  const contentRef = React.useRef<HTMLDivElement>(null);
  const pressStartedInside = React.useRef(false);

  const id = React.useId();
  const contentId = `${id}-content`;
  const titleId = `${id}-title`;
  const triggerElement = trigger as React.ReactElement<TriggerProps>;
  const triggerId = triggerElement.props.id ?? `${id}-trigger`;

  const { setReference, setFloating, floatingStyles } = useFloatingPosition(open, placement);

  const setOpen = (next: boolean) => {
    if (openProp === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  };

  const scopeProps = useOverlayFocus(open, contentRef);
  useOverlayEscape(open, true, () => setOpen(false));

  React.useEffect(() => {
    if (open) setReference(triggerWrapperRef.current?.firstElementChild ?? null);
    setMounted(open);
  }, [open, setReference]);

  React.useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      const inside = pressStartedInside.current;
      pressStartedInside.current = false;
      if (!inside && !triggerWrapperRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  });

  const setContent = React.useCallback(
    (node: HTMLDivElement | null) => {
      contentRef.current = node;
      setFloating(node);
    },
    [setFloating]
  );

  const showContent = open && mounted;

  return (
    <>
      <span ref={triggerWrapperRef} className={styles.trigger}>
        {React.cloneElement(triggerElement, {
          id: triggerId,
          "aria-haspopup": "dialog",
          "aria-expanded": open,
          "aria-controls": showContent ? contentId : undefined,
          onClick: (e: React.MouseEvent<HTMLElement>) => {
            triggerElement.props.onClick?.(e);
            // Safari doesn't focus buttons on click, and focus has to return here.
            e.currentTarget.focus();
            setOpen(!open);
          },
        })}
      </span>
      {showContent &&
        createPortal(
          <FocusScope asChild loop {...scopeProps}>
            <div
              ref={setContent}
              id={contentId}
              className={`${styles.popover} ${className || ""}`}
              style={{ ...style, ...floatingStyles }}
              role="dialog"
              aria-label={title ? undefined : ariaLabel}
              aria-labelledby={title ? titleId : ariaLabel ? undefined : triggerId}
              // React events also bubble up from portals, so this covers popovers
              // and modals rendered inside this one.
              onPointerDown={() => {
                pressStartedInside.current = true;
              }}
            >
              {title && <div id={titleId} className={styles.title}>{title}</div>}
              {children}
            </div>
          </FocusScope>,
          document.body
        )}
    </>
  );
};

Popover.displayName = "Popover";
