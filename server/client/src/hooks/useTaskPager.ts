import { useEffect, useRef, useState, type PointerEvent, type MouseEvent as ReactMouseEvent } from "react";
import type { DragMoveEvent, DragStartEvent } from "@dnd-kit/core";

function resetSlide(board: HTMLDivElement | null) {
  board?.removeAttribute("data-swiping");
  board?.style.removeProperty("--swipe-x");
}

const phone = "(width < 48rem)";

export function useTaskPager(count: number) {
  const [mobile, setMobile] = useState(() => window.matchMedia(phone).matches);
  const [index, select] = useState(0);
  const boardRef = useRef<HTMLDivElement>(null);
  const origin = useRef<{ x: number; y: number; width: number; id: number } | null>(null);
  const swiped = useRef(false);
  const dragX = useRef(0);
  const [edge, setEdge] = useState(0);

  useEffect(() => {
    const media = window.matchMedia(phone);
    const resize = () => {
      resetSlide(boardRef.current);
      setMobile(media.matches);
      setEdge(0);
      origin.current = null;
    };
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);

  const adjacent = (direction: number) => Math.max(0, Math.min(count - 1, index + direction));

  useEffect(() => {
    if (!edge || !mobile) return;
    // A short dwell avoids accidental switches. Holding the edge crosses another column.
    const step = () => select((page) => Math.max(0, Math.min(count - 1, page + edge)));
    const first = window.setTimeout(step, 300);
    const repeat = window.setInterval(step, 1100);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(repeat);
    };
  }, [edge, mobile, count]);

  const swipe = {
    onPointerDown(event: PointerEvent<HTMLDivElement>) {
      if (!mobile || !event.isPrimary) return;
      swiped.current = false;
      origin.current = { x: event.clientX, y: event.clientY, width: event.currentTarget.clientWidth, id: event.pointerId };
    },
    onPointerMove(event: PointerEvent<HTMLDivElement>) {
      const start = origin.current;
      if (!start || start.id !== event.pointerId) return;
      const dx = event.clientX - start.x;
      if (!swiped.current) {
        if (Math.abs(dx) < 10 || Math.abs(dx) <= Math.abs(event.clientY - start.y) * 1.4) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        swiped.current = true;
        event.currentTarget.dataset.swiping = "true";
      }
      // Update only the translation during the gesture, without re-rendering every task.
      const atLimit = adjacent(dx < 0 ? 1 : -1) === index;
      const distance = Math.min(Math.abs(dx), start.width) * (atLimit ? .14 : 1);
      event.currentTarget.style.setProperty("--swipe-x", Math.sign(dx) * distance + "px");
    },
    onClickCapture(event: ReactMouseEvent) {
      if (swiped.current && event.detail) event.stopPropagation();
      swiped.current = false;
    },
    onPointerCancel() {
      origin.current = null;
      resetSlide(boardRef.current);
    },
    onPointerUp(event: PointerEvent) {
      const start = origin.current;
      if (!start || start.id !== event.pointerId) return;
      origin.current = null;
      resetSlide(boardRef.current);
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.abs(dx) >= 40 && (swiped.current || Math.abs(dx) > Math.abs(dy) * 1.4)) {
        swiped.current = true;
        select(adjacent(dx < 0 ? 1 : -1));
      }
    },
  };

  const startDrag = ({ activatorEvent }: DragStartEvent) => {
    origin.current = null;
    resetSlide(boardRef.current);
    dragX.current = "touches" in activatorEvent
      ? (activatorEvent as TouchEvent).touches[0].clientX
      : (activatorEvent as MouseEvent).clientX;
  };

  const moveDrag = ({ delta }: DragMoveEvent) => {
    if (!mobile || !boardRef.current) return;
    const { left, right } = boardRef.current.getBoundingClientRect();
    const x = dragX.current + delta.x;
    setEdge(x < left + 28 ? -1 : x > right - 28 ? 1 : 0);
  };

  return { mobile, index, select, boardRef, swipe, startDrag, moveDrag, stopDrag: () => setEdge(0) };
}
