"use client";

import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { Zoom } from "@visx/zoom";
import { ParentSize } from "@visx/responsive";

interface GraphCanvasProps {
  /** Intrinsic content size in SVG user units. The canvas fits-to-frame. */
  contentWidth: number;
  contentHeight: number;
  /** Label for screen readers. Required. */
  ariaLabel: string;
  /** Offscreen narrative text — what a sighted user gets from the graph. */
  ariaDescription?: string;
  /** SVG content (nodes, edges, overlays) in content coordinates. */
  children: (transform: { scale: number }) => ReactNode;
  /** Optional fixed-position overlay rendered above the SVG (legend etc.). */
  overlay?: ReactNode;
}

/**
 * Shared SVG primitive for state-chart and rights-graph views. Wraps the
 * content in a visx Zoom (drag-to-pan, wheel-to-zoom, double-click-to-reset)
 * and a ParentSize for fluid sizing. Renders an offscreen description so the
 * visualization is reachable by screen-reader users.
 */
export function GraphCanvas({
  contentWidth,
  contentHeight,
  ariaLabel,
  ariaDescription,
  children,
  overlay,
}: GraphCanvasProps) {
  return (
    <div className="relative h-full w-full overflow-hidden rounded-md border border-border-hairline bg-bg-surface-muted">
      <ParentSize>
        {({ width, height }) => {
          if (width === 0 || height === 0) return null;
          // Initial transform: fit content into viewport with a small margin.
          const margin = 16;
          const scaleX = (width - margin * 2) / contentWidth;
          const scaleY = (height - margin * 2) / contentHeight;
          const fit = Math.min(scaleX, scaleY, 1);
          const initialTx = (width - contentWidth * fit) / 2;
          const initialTy = (height - contentHeight * fit) / 2;
          return (
            <Zoom<SVGSVGElement>
              width={width}
              height={height}
              scaleXMin={0.4}
              scaleXMax={3.5}
              scaleYMin={0.4}
              scaleYMax={3.5}
              initialTransformMatrix={{
                scaleX: fit,
                scaleY: fit,
                translateX: initialTx,
                translateY: initialTy,
                skewX: 0,
                skewY: 0,
              }}
            >
              {(zoom) => (
                <CanvasInner
                  zoom={zoom}
                  width={width}
                  height={height}
                  ariaLabel={ariaLabel}
                  ariaDescription={ariaDescription}
                >
                  {children({ scale: zoom.transformMatrix.scaleX })}
                </CanvasInner>
              )}
            </Zoom>
          );
        }}
      </ParentSize>
      {overlay && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 p-3">
          {overlay}
        </div>
      )}
    </div>
  );
}

interface CanvasInnerProps {
  // visx Zoom render-prop arg; typed loosely to avoid pulling generic
  // wiring through this file.
  zoom: {
    transformMatrix: { scaleX: number; scaleY: number; translateX: number; translateY: number };
    dragStart: (e: React.MouseEvent | React.TouchEvent) => void;
    dragMove: (e: React.MouseEvent | React.TouchEvent) => void;
    dragEnd: () => void;
    isDragging: boolean;
    handleWheel: (e: React.WheelEvent) => void;
    reset: () => void;
  };
  width: number;
  height: number;
  ariaLabel: string;
  ariaDescription?: string;
  children: ReactNode;
}

function CanvasInner({
  zoom,
  width,
  height,
  ariaLabel,
  ariaDescription,
  children,
}: CanvasInnerProps) {
  const ref = useRef<SVGSVGElement | null>(null);

  // Wheel events on a passive listener default-scroll the page; visx Zoom
  // wants to intercept them. Attach a non-passive native listener.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handler = (e: WheelEvent) => {
      e.preventDefault();
      zoom.handleWheel(e as unknown as React.WheelEvent);
    };
    el.addEventListener("wheel", handler, { passive: false });
    return () => el.removeEventListener("wheel", handler);
  }, [zoom]);

  const onMouseDown = useCallback(
    (e: React.MouseEvent) => zoom.dragStart(e),
    [zoom],
  );
  const onMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (zoom.isDragging) zoom.dragMove(e);
    },
    [zoom],
  );
  const onMouseUp = useCallback(() => zoom.dragEnd(), [zoom]);
  const onDoubleClick = useCallback(() => zoom.reset(), [zoom]);

  const m = zoom.transformMatrix;
  const transform = `matrix(${m.scaleX} 0 0 ${m.scaleY} ${m.translateX} ${m.translateY})`;

  return (
    <svg
      ref={ref}
      width={width}
      height={height}
      role="img"
      aria-label={ariaLabel}
      style={{ touchAction: "none", cursor: zoom.isDragging ? "grabbing" : "grab" }}
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
      onMouseLeave={onMouseUp}
      onDoubleClick={onDoubleClick}
    >
      {ariaDescription && (
        <desc>{ariaDescription}</desc>
      )}
      <g transform={transform}>{children}</g>
    </svg>
  );
}
