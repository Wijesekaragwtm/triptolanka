import localFont from "next/font/local";

/**
 * General Sans (Indian Type Foundry / Fontshare)
 * Source URL: https://www.fontshare.com/fonts/general-sans
 * Date obtained: 2026-11-08
 * SHA-256 (GeneralSans-Bold.woff2): A29EAB9B114F3C631CB24D537400DFB8D0CEEA8CC9FB514864A68C4EAD960490
 * Status: NEEDS OWNER INPUT (Owner reviewing license; NOT referenced in production font config).
 */
export const generalSansPendingApproval = localFont({
  src: [
    {
      path: "../../public/fonts/general-sans/GeneralSans-Bold.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-general-sans-pending",
  display: "swap",
  fallback: ["Inter", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
});

export const dmSans = localFont({
  src: [
    {
      path: "../../public/fonts/dm-sans/DMSans-Regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../public/fonts/dm-sans/DMSans-Medium.woff2",
      weight: "500",
      style: "normal",
    },
  ],
  variable: "--font-dm-sans",
  display: "swap",
  fallback: ["Inter", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
});

export const jetbrainsMono = localFont({
  src: [
    {
      path: "../../public/fonts/jetbrains-mono/JetBrainsMono-Regular.woff2",
      weight: "400",
      style: "normal",
    },
  ],
  variable: "--font-jetbrains-mono",
  display: "swap",
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "monospace"],
});
