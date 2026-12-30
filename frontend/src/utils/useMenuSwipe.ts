import { useEffect, type ComponentRef, type RefObject } from "react";
import { Platform, type View } from "react-native";

// How far a finger goes before its direction counts, and before the menu moves.
const DECIDE = 10;
const SWIPE = 40;

// Something under the finger that uses the sideways move itself: a row of chips scrolled away from its start, a
// handle, the field being typed in.
const isTaken = (target: Element, area: Element, toRight: boolean) => {
  if (target === document.activeElement && target.matches("input, textarea")) return true;
  for (let node: Element | null = target; node && node !== area; node = node.parentElement) {
    const { overflowX, touchAction } = getComputedStyle(node);
    if (touchAction === "none") return true;
    const room = node.scrollWidth - node.clientWidth;
    if (room > 1 && /auto|scroll/.test(overflowX) && (toRight ? node.scrollLeft > 0 : node.scrollLeft < room - 1)) return true;
  }
  return false;
};

// In the browser the side menu has no swipe of its own (react-native-drawer-layout). It opens from anywhere on the
// screen, not only from the edge: there Android's own "back" gesture comes first.
export const useMenuSwipe = (areaRef: RefObject<ComponentRef<typeof View> | null>, open: boolean, openMenu: () => void, closeMenu: () => void) => {
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const area = areaRef.current as unknown as HTMLElement | null;
    if (!area) return;
    let start: { x: number; y: number; sideways: boolean } | null = null;

    const onStart = (event: TouchEvent) => {
      const [touch] = event.touches;
      // Two fingers, or a page zoomed in: the browser's own moves.
      const free = event.touches.length === 1 && (window.visualViewport?.scale ?? 1) <= 1.01;
      start = free ? { x: touch.clientX, y: touch.clientY, sideways: false } : null;
    };
    const onMove = (event: TouchEvent) => {
      if (!start) return;
      const [touch] = event.touches;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (!start.sideways) {
        if (Math.hypot(dx, dy) < DECIDE) return;
        const wanted = Math.abs(dx) > Math.abs(dy) * 1.5 && dx > 0 !== open;
        if (!wanted || isTaken(event.target as Element, area, dx > 0)) {
          start = null;
          return;
        }
        start.sideways = true;
      }
      if ((open ? -dx : dx) < SWIPE) return;
      start = null;
      if (open) closeMenu();
      else openMenu();
    };
    const onEnd = () => {
      start = null;
    };

    area.addEventListener("touchstart", onStart, { passive: true });
    area.addEventListener("touchmove", onMove, { passive: true });
    area.addEventListener("touchend", onEnd);
    area.addEventListener("touchcancel", onEnd);
    return () => {
      area.removeEventListener("touchstart", onStart);
      area.removeEventListener("touchmove", onMove);
      area.removeEventListener("touchend", onEnd);
      area.removeEventListener("touchcancel", onEnd);
    };
  }, [areaRef, open, openMenu, closeMenu]);
};
