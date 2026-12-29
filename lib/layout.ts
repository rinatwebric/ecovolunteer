import { Platform, useWindowDimensions } from "react-native";

/** Web breakpoints: below tablet the app keeps its phone layout, tablet
 *  widens the frame, desktop (>=1024) switches to the sidebar shell with
 *  multi-column content. Native platforms always report phone layout so
 *  the mobile apps keep their bottom-tab navigation untouched. */
export const TABLET_MIN_WIDTH = 768;
export const DESKTOP_MIN_WIDTH = 1024;
export const WIDE_MIN_WIDTH = 1440;
export const ULTRAWIDE_MIN_WIDTH = 1920;

export interface LayoutMode {
  width: number;
  height: number;
  isTablet: boolean;
  isDesktop: boolean;
  isWide: boolean;
  isUltrawide: boolean;
}

export function useLayoutMode(): LayoutMode {
  const { width, height } = useWindowDimensions();
  const isWeb = Platform.OS === "web";
  return {
    width,
    height,
    isTablet: isWeb && width >= TABLET_MIN_WIDTH,
    isDesktop: isWeb && width >= DESKTOP_MIN_WIDTH,
    isWide: isWeb && width >= WIDE_MIN_WIDTH,
    isUltrawide: isWeb && width >= ULTRAWIDE_MIN_WIDTH,
  };
}
