import { useEffect, type ComponentRef, type RefObject } from "react";
import type { View } from "react-native";

// One notch of a mouse wheel is about 100; a touchpad sends many small moves instead.
const STEP = 60;
// A turn to the next month stays in view at least this long.
const REST_MS = 150;
// A touchpad glides on after the fingers are gone: until it is quiet for this long, it is the same swipe.
const QUIET_MS = 120;

// Turns a wheel or a touchpad swipe over `area` into steps: 1 down, -1 up. A swipe is one step however long it glides.
export const useWheelSteps = (areaRef: RefObject<ComponentRef<typeof View> | null>, onStep: (by: 1 | -1) => void) => {
  useEffect(() => {
    const area = areaRef.current as unknown as HTMLElement | null;
    if (!area) return;
    let sum = 0;
    let steppedAt = -Infinity;
    let lastAt = -Infinity;
    let spent = false;

    const onWheel = (event: WheelEvent) => {
      // With Ctrl it zooms the page.
      if (event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      // Firefox counts in lines.
      const delta = event.deltaMode === 1 ? event.deltaY * 33 : event.deltaY;
      const now = event.timeStamp;
      if (now - lastAt > QUIET_MS || Math.sign(delta) !== Math.sign(sum)) {
        sum = 0;
        spent = false;
      }
      lastAt = now;
      sum += delta;
      // A whole notch at once is a mouse: each one counts, even turned quickly.
      const notch = Math.abs(delta) >= STEP;
      if (now - steppedAt < REST_MS || (!notch && (spent || Math.abs(sum) < STEP))) return;
      steppedAt = now;
      spent = true;
      onStep(delta > 0 ? 1 : -1);
    };
    area.addEventListener("wheel", onWheel, { passive: true });
    return () => area.removeEventListener("wheel", onWheel);
  }, [areaRef, onStep]);
};
