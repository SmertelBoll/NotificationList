import { createContext, useContext } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// True for the screens above the bottom menu: the menu keeps clear of the phone's own bar, they don't have to.
export const AboveMenu = createContext(false);

// The height of the phone's navigation bar, for what is pinned to the bottom of a screen.
export const useBottomInset = () => {
  const { bottom } = useSafeAreaInsets();
  return useContext(AboveMenu) ? 0 : bottom;
};
