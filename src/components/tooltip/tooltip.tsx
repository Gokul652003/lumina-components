import React from "react";
import { cva } from "class-variance-authority";
import styles from "./tooltip.module.scss";

const tooltipVariants = cva(styles.tooltip, {
  variants: {
    placement: {
      top: styles.top,
      bottom: styles.bottom,
      left: styles.left,
      right: styles.right,
    },
  },
  defaultVariants: {
    placement: "top",
  },
});

export interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactNode;
  placement?: "top" | "bottom" | "left" | "right";
  delay?: number;
  color?: string;
  className?: string;
  style?: React.CSSProperties;
}

// Points the trigger at the tooltip text. Only a single element can be a trigger;
// a component has to pass `aria-describedby` on to its DOM element.
function describeTrigger(children: React.ReactNode, tooltipId: string) {
  if (!React.isValidElement<React.AriaAttributes>(children) || children.type === React.Fragment) {
    return children;
  }
  const describedBy = [children.props["aria-describedby"], tooltipId].filter(Boolean).join(" ");
  return React.cloneElement(children, { "aria-describedby": describedBy });
}

export const Tooltip: React.FC<TooltipProps> = ({
  content,
  children,
  placement = "top",
  delay = 300,
  color,
  className,
  style,
}) => {
  const [visible, setVisible] = React.useState(false);
  const tooltipId = React.useId();
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setVisible(true), delay);
  };

  const hide = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    setVisible(false);
  };

  React.useEffect(() => {
    if (!visible) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Tells a surrounding Modal or Drawer that this key press is handled.
      e.preventDefault();
      setVisible(false);
    };
    // Capture, so that this runs before the Modal's own document listener.
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, [visible]);

  const tooltipStyle: React.CSSProperties = color
    ? ({ "--tooltip-bg": color } as React.CSSProperties)
    : {};

  return (
    <span
      className={`${styles.wrapper} ${className || ""}`}
      style={style}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {describeTrigger(children, tooltipId)}
      <span
        id={tooltipId}
        className={`${tooltipVariants({ placement })} ${visible ? styles.visible : ""}`}
        role="tooltip"
        style={{ ...tooltipStyle, opacity: visible ? 1 : undefined }}
      >
        {content}
        <span className={styles.arrow} />
      </span>
    </span>
  );
};

Tooltip.displayName = "Tooltip";
