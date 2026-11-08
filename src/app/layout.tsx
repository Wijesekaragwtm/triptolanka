import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Fraunces, Manrope } from "next/font/google";
import { generalSans, dmSans, jetbrainsMono } from "@/app/fonts";
import { generateOrganizationJsonLd } from "@/lib/seo/metadata";
import { getSiteUrl } from "@/lib/seo/config";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import "./globals.css";

// Retain legacy font variables during Step 1 migration
const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "Pearlians | Sri Lanka Bespoke Tour Engine & DMC",
    template: "%s | Pearlians Sri Lanka",
  },
  description:
    "Bespoke multi-stop Sri Lanka journeys with transparent instant pricing, private chauffeur transport, boutique stays, and seamless operations.",
  manifest: "/manifest.json",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Pearlians Sri Lanka",
    title: "Pearlians | Sri Lanka Bespoke Tour Engine & DMC",
    description:
      "Craft your bespoke Sri Lanka journey with instant, honest pricing, fatigue-aware route planning, and verified chauffeur guides.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Pearlians | Sri Lanka Bespoke Tour Engine",
    description:
      "Bespoke multi-stop Sri Lanka journeys with transparent instant pricing and verified chauffeur guides.",
  },
};

// Immediate pre-paint theme initializer (avoids FOUC)
const themeInitializerScript = `
(function() {
  try {
    var match = document.cookie.match(/(?:^|; )pearlians_theme=([^;]*)/);
    var cookieTheme = match ? decodeURIComponent(match[1]) : null;
    var stored = cookieTheme || localStorage.getItem('pearlians_theme');
    var isDark = stored === 'dark' || (!stored && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (isDark) {
      document.documentElement.classList.add('dark', 'theme-dark');
      document.documentElement.classList.remove('theme-light');
      document.documentElement.style.colorScheme = 'dark';
    } else {
      document.documentElement.classList.remove('dark', 'theme-dark');
      document.documentElement.classList.add('theme-light');
      document.documentElement.style.colorScheme = 'light';
    }
  } catch (e) {}
})();
`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const orgJsonLd = generateOrganizationJsonLd();
  const cookieStore = await cookies();
  const serverTheme = cookieStore.get("pearlians_theme")?.value;
  const initialThemeClass =
    serverTheme === "dark"
      ? "dark theme-dark"
      : serverTheme === "light"
      ? "theme-light"
      : "";

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${generalSans.variable} ${dmSans.variable} ${jetbrainsMono.variable} ${fraunces.variable} ${manrope.variable} ${initialThemeClass}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitializerScript }} />
      </head>
      <body className="min-h-screen antialiased bg-canvas text-primary-ink font-sans transition-colors duration-200">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
        />
        <ThemeProvider initialServerTheme={serverTheme as any}>{children}</ThemeProvider>
      </body>
    </html>
  );
}
