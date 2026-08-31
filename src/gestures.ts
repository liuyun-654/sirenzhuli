import { useCallback, useEffect, useRef, useState } from "react";

/* ??? iOS ?????? ??? */
export const SPRING = "cubic-bezier(0.32, 0.72, 0, 1)";
export const SPRING_SNAP = "cubic-bezier(0.175, 0.885, 0.32, 1.275)";

/* ??? ?????? ??? */
interface SwipeBackOptions {
  enabled: boolean;
  onBack: () => void;
  edgeWidth?: number;
  threshold?: number;
}

export function useSwipeBack({
  enabled,
  onBack,
  edgeWidth = 24,
  threshold = 80,
}: SwipeBackOptions) {
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startX = useRef(0);
  const startY = useRef(0);
  const locked = useRef<"h" | "v" | null>(null);

  const onTouchStart = useCallback(
    (e: TouchEvent) => {
      if (!enabled) return;
      const t = e.touches[0];
      if (t.clientX > edgeWidth) return;
      startX.current = t.clientX;
      startY.current = t.clientY;
      locked.current = null;
      setDragging(true);
      setDragX(0);
    },
    [enabled, edgeWidth],
  );

  const onTouchMove = useCallback(
    (e: TouchEvent) => {
      if (!dragging) return;
      const t = e.touches[0];
      const dx = t.clientX - startX.current;
      const dy = t.clientY - startY.current;

      if (!locked.current) {
        if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
          locked.current = Math.abs(dx) > Math.abs(dy) ? "h" : "v";
          if (locked.current === "v") {
            setDragging(false);
            return;
          }
        }
      }
      if (locked.current !== "h") return;
      e.preventDefault();
      setDragX(Math.max(0, dx));
    },
    [dragging],
  );

  const onTouchEnd = useCallback(() => {
    if (!dragging) return;
    setDragging(false);
    if (dragX >= threshold) {
      onBack();
    }
    setDragX(0);
  }, [dragging, dragX, threshold, onBack]);

  useEffect(() => {
    document.addEventListener("touchstart", onTouchStart, { passive: true });
    document.addEventListener("touchmove", onTouchMove, { passive: false });
    document.addEventListener("touchend", onTouchEnd, { passive: true });
    return () => {
      document.removeEventListener("touchstart", onTouchStart);
      document.removeEventListener("touchmove", onTouchMove);
      document.removeEventListener("touchend", onTouchEnd);
    };
  }, [onTouchStart, onTouchMove, onTouchEnd]);

  return { dragX, dragging };
}

/* ??? ??????? ??? */
interface SwipeRowOptions {
  threshold?: number;
  maxSwipe?: number;
}

export function useSwipeRow({ threshold = 72, maxSwipe = 160 }: SwipeRowOptions = {}) {
  const [offset, setOffset] = useState(0);
  const [swiping, setSwiping] = useState(false);
  const startX = useRef(0);
  const startY = useRef(0);
  const locked = useRef<"h" | "v" | null>(null);
  const currentOffset = useRef(0);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      startX.current = e.clientX;
      startY.current = e.clientY;
      locked.current = null;
      currentOffset.current = offset;
      setSwiping(true);
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    },
    [offset],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!swiping) return;
      const dx = e.clientX - startX.current;
      const dy = e.clientY - startY.current;

      if (!locked.current) {
        if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
          locked.current = Math.abs(dx) > Math.abs(dy) ? "h" : "v";
          if (locked.current === "v") {
            setSwiping(false);
            return;
          }
        }
      }
      if (locked.current !== "h") return;

      let newOffset = currentOffset.current + dx;
      newOffset = Math.min(0, Math.max(-maxSwipe, newOffset));
      setOffset(newOffset);
    },
    [swiping, maxSwipe],
  );

  const onPointerUp = useCallback(() => {
    if (!swiping) return;
    setSwiping(false);
    // Snap: open if past threshold, close otherwise
    if (offset < -threshold) {
      setOffset(-maxSwipe);
    } else {
      setOffset(0);
    }
  }, [swiping, offset, threshold, maxSwipe]);

  const close = useCallback(() => setOffset(0), []);

  return {
    offset,
    swiping,
    close,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
    },
  };
}

/* ??? ???????? ??? */
interface DragSheetOptions {
  onDismiss: () => void;
  dismissThreshold?: number;
}

export function useDragSheet({
  onDismiss,
  dismissThreshold = 100,
}: DragSheetOptions) {
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startY = useRef(0);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    startY.current = e.clientY;
    setDragging(true);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }, []);

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!dragging) return;
      const dy = e.clientY - startY.current;
      setDragY(Math.max(0, dy)); // Only allow dragging down
    },
    [dragging],
  );

  const onPointerUp = useCallback(() => {
    if (!dragging) return;
    setDragging(false);
    if (dragY >= dismissThreshold) {
      onDismiss();
    }
    setDragY(0);
  }, [dragging, dragY, dismissThreshold, onDismiss]);

  return {
    dragY,
    dragging,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
    },
  };
}
