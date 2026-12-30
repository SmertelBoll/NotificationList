import { useState, type ReactNode } from "react";
import { Platform, View, type ViewStyle } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing } from "@/theme/tokens";

// The room the handle takes at the right edge of a row.
export const HANDLE_WIDTH = 48;

type Drag = { from: number; to: number; dy: number };

type Props<T> = {
  items: T[];
  keyOf: (item: T) => string;
  // Every row is this high, so where a dragged one stands follows from how far it went.
  rowHeight: number;
  renderRow: (item: T, picked: boolean) => ReactNode;
  handleLabel: string;
  onMove: (from: number, to: number) => void;
};

// A short list whose rows are moved by the handle on the right: the others make room at once.
export function ReorderList<T>({ items, keyOf, rowHeight, renderRow, handleLabel, onMove }: Props<T>) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const step = rowHeight + spacing.sm;
  const placeOf = (from: number, dy: number) => Math.min(items.length - 1, Math.max(0, from + Math.round(dy / step)));

  const offsetOf = (index: number) => {
    if (!drag) return 0;
    if (index === drag.from) return drag.dy;
    if (index > drag.from && index <= drag.to) return -step;
    return index < drag.from && index >= drag.to ? step : 0;
  };

  return (
    <View style={{ gap: spacing.sm }}>
      {items.map((item, index) => {
        const picked = drag?.from === index;
        // Only while dragging: once dropped, the rows already stand in their new places.
        const smooth = Platform.OS === "web" && drag && !picked ? ({ transitionProperty: "transform", transitionDuration: "150ms" } as ViewStyle) : null;
        return (
          <View key={keyOf(item)} style={[{ height: rowHeight, zIndex: picked ? 1 : 0, transform: [{ translateY: offsetOf(index) }] }, smooth]}>
            {renderRow(item, picked)}
            {items.length > 1 && (
              <Handle
                label={handleLabel}
                onDrag={(dy) => setDrag({ from: index, to: placeOf(index, dy), dy })}
                onDrop={(dy) => {
                  setDrag(null);
                  if (dy !== null) onMove(index, placeOf(index, dy));
                }}
              />
            )}
          </View>
        );
      })}
    </View>
  );
}

// onDrop gets null when the drag was broken off, e.g. by a call.
function Handle({ label, onDrag, onDrop }: { label: string; onDrag: (dy: number) => void; onDrop: (dy: number | null) => void }) {
  const { colors } = useTheme();
  const pan = usePanGesture({
    runOnJS: true,
    minDistance: 2,
    onActivate: () => onDrag(0),
    onUpdate: (event) => onDrag(event.translationY),
    onDeactivate: (event) => onDrop(event.canceled ? null : event.translationY),
  });
  return (
    <GestureDetector gesture={pan} touchAction="none">
      <View
        accessible
        accessibilityLabel={label}
        style={[
          { position: "absolute", right: 0, top: 0, bottom: 0, width: HANDLE_WIDTH, alignItems: "center", justifyContent: "center" },
          Platform.OS === "web" && ({ cursor: "grab" } as unknown as ViewStyle),
        ]}
      >
        <MaterialCommunityIcons name="drag-horizontal-variant" size={24} color={colors.textSecondary} />
      </View>
    </GestureDetector>
  );
}
