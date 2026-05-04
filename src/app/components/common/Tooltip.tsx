import {
  type PropsWithChildren,
  type ReactNode,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useAnimatedPresence } from "../../hooks/useAnimatedPresence";
import { cn } from "../../utils/cn";

type TooltipPlacement = "top" | "right" | "left";

type TooltipProps = PropsWithChildren<{
  content: ReactNode;
  placement?: Exclude<TooltipPlacement, "left">;
  className?: string;
  contentClassName?: string;
}>;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

export function Tooltip({
  content,
  placement = "top",
  className,
  contentClassName,
  children,
}: TooltipProps) {
  const [open, setOpen] = useState(false);
  const present = useAnimatedPresence(open, 120);
  const tooltipId = useId();
  const anchorRef = useRef<HTMLSpanElement>(null);
  const tooltipRef = useRef<HTMLSpanElement>(null);
  const [position, setPosition] = useState<{
    left: number;
    top: number;
    placement: TooltipPlacement;
  }>({
    left: 0,
    top: 0,
    placement,
  });
  const [positionReady, setPositionReady] = useState(false);

  useLayoutEffect(() => {
    if (!present) {
      setPositionReady(false);
      return;
    }

    const updatePosition = () => {
      const rect = anchorRef.current?.getBoundingClientRect();
      if (!rect) {
        return;
      }

      const tooltipRect = tooltipRef.current?.getBoundingClientRect();
      const tooltipWidth = tooltipRect?.width ?? 0;
      const viewportPadding = 12;
      const viewportWidth = window.innerWidth;
      const inlineGap = 10;
      let nextPlacement: TooltipPlacement = placement;
      let left = rect.left + rect.width / 2;
      let top = rect.top - 8;

      if (placement === "right") {
        const rightLeft = rect.right + inlineGap;
        const wouldClipRight = rightLeft + tooltipWidth > viewportWidth - viewportPadding;
        const hasRoomOnLeft = rect.left - inlineGap - tooltipWidth >= viewportPadding;

        if (wouldClipRight && hasRoomOnLeft) {
          nextPlacement = "left";
          left = clamp(
            rect.left - inlineGap,
            viewportPadding + tooltipWidth,
            viewportWidth - viewportPadding,
          );
        } else {
          left = clamp(rightLeft, viewportPadding, viewportWidth - viewportPadding - tooltipWidth);
        }
        top = rect.top + rect.height / 2;
      } else {
        left = clamp(
          left,
          viewportPadding + tooltipWidth / 2,
          viewportWidth - viewportPadding - tooltipWidth / 2,
        );
      }

      setPosition({ left, top, placement: nextPlacement });
      setPositionReady(true);
    };

    updatePosition();
    const frameId = window.requestAnimationFrame(updatePosition);
    const resizeObserver =
      typeof ResizeObserver !== "undefined" && tooltipRef.current
        ? new ResizeObserver(updatePosition)
        : null;
    resizeObserver?.observe(tooltipRef.current as Element);
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);

    return () => {
      window.cancelAnimationFrame(frameId);
      resizeObserver?.disconnect();
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [present, placement]);

  return (
    <span
      ref={anchorRef}
      className={cn("tooltip-anchor", className)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      aria-describedby={open ? tooltipId : undefined}
    >
      {children}
      {present
        ? createPortal(
            <span
              id={tooltipId}
              role="tooltip"
              data-open={open ? "true" : "false"}
              ref={tooltipRef}
              data-placement={position.placement}
              data-ready={positionReady ? "true" : "false"}
              style={{ left: `${position.left}px`, top: `${position.top}px` }}
              className={cn("tooltip-content", contentClassName)}
            >
              {content}
            </span>,
            document.body,
          )
        : null}
    </span>
  );
}
