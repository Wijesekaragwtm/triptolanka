import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { dmSans, jetbrainsMono } from "@/app/fonts";
import { generateOrganizationJsonLd } from "@/lib/seo/metadata";
import { getSiteUrl } from "@/lib/seo/config";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { THEME_INIT_SCRIPT } from "@/lib/security/theme-script";
import { MockModeBanner } from "@/components/common/MockModeBanner";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "TripToLanka | Sri Lanka Bespoke Tour Engine & DMC",
    template: "%s | TripToLanka Sri Lanka",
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
    siteName: "TripToLanka Sri Lanka",
    title: "TripToLanka | Sri Lanka Bespoke Tour Engine & DMC",
    description:
      "Craft your bespoke Sri Lanka journey with instant, honest pricing, fatigue-aware route planning, and verified chauffeur guides.",
  },
  twitter: {
    card: "summary_large_image",
    title: "TripToLanka | Sri Lanka Bespoke Tour Engine",
    description:
      "Bespoke multi-stop Sri Lanka journeys with transparent instant pricing and verified chauffeur guides.",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const orgJsonLd = generateOrganizationJsonLd();
  const cookieStore = await cookies();
  const headerStore = await headers();
  const nonce = headerStore.get("x-nonce") || undefined;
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
      className={`${dmSans.variable} ${jetbrainsMono.variable} ${initialThemeClass}`}
    >
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased bg-canvas text-primary-ink font-sans transition-colors duration-200">
        <script
          nonce={nonce}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
        />
        <MockModeBanner />
        <ThemeProvider initialServerTheme={serverTheme as any}>{children}</ThemeProvider>
      </body>
    </html>
  );
}
