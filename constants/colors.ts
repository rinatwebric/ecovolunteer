const Colors = {
  light: {
    scheme: "light",
    text: "#1A1C1E",
    textSecondary: "#596660",
    background: "#F8FAF9",
    surface: "#FFFFFF",
    surfaceSecondary: "#F0F4F2",
    tint: "#2D9F6F",
    primaryButton: "#18714D",
    tintLight: "#E8F5EE",
    accent: "#FF8C42",
    danger: "#EF4444",
    dangerLight: "#FEE2E2",
    success: "#10B981",
    successLight: "#D1FAE5",
    warning: "#F59E0B",
    warningLight: "#FEF3C7",
    border: "#E5E7EB",
    tabIconDefault: "#65746B",
    tabIconSelected: "#166A4B",
    cardShadow: "rgba(0,0,0,0.06)",
    overlay: "rgba(0,0,0,0.5)",
    pending: "#F59E0B",
    approved: "#10B981",
    rejected: "#EF4444",
  },
  // Same leaf-green identity on a deep green-charcoal ground: surfaces step
  // up in tone (#121714 -> #1A211D -> #232B27) instead of pure black, and
  // the brand tint is brightened only where it sits on the dark ground as
  // an icon/text accent (tabIconSelected), not as a button fill.
  dark: {
    scheme: "dark",
    text: "#F2F5F3",
    textSecondary: "#A7B8AE",
    background: "#121714",
    surface: "#1A211D",
    surfaceSecondary: "#232B27",
    tint: "#2D9F6F",
    primaryButton: "#18714D",
    tintLight: "#173528",
    accent: "#FF8C42",
    danger: "#F87171",
    dangerLight: "#3A1F1F",
    success: "#34D399",
    successLight: "#14332A",
    warning: "#FBBF24",
    warningLight: "#38300F",
    border: "#2A332E",
    tabIconDefault: "#8A978F",
    tabIconSelected: "#45C98D",
    cardShadow: "rgba(0,0,0,0.4)",
    overlay: "rgba(0,0,0,0.65)",
    pending: "#FBBF24",
    approved: "#34D399",
    rejected: "#F87171",
  },
};

export type Palette = (typeof Colors)["light"];
export type ColorSchemeName = "light" | "dark";

export default Colors;
