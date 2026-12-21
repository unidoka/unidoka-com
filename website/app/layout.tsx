import "./globals.css";
import type { Metadata } from "next";
import { TooltipProvider } from "@/components/ui/tooltip";
import localFont from "next/font/local";
import { ThemeProvider } from "@/providers/theme-provider";
import { LanguageProvider } from "@/providers/language-provider";
import UserProvider from "@/entities/user/model/user-context";
import ClientRootLayout from "./client-layout";
import { CookieConsent } from "@/components/layout/marketing/cookie-consent";
import { YandexMetrika } from "@/components/layout/marketing/yandex-metrika";
import { ImageFallback } from "@/components/ui/image-fallback";

export const Geist = localFont({
  src: "../public/fonts/Geist-VariableFont_wght.woff2",
  variable: "--font-sans",
});

const rawRoot = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "").trim();
const cleanRoot = rawRoot.replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
const SITE_URL = cleanRoot ? `https://${cleanRoot}` : "http://localhost:3000";

const SITE_TITLE = "Unidoka: вместе - лучше";
const SITE_DESCRIPTION =
  "Создание решений будущего и развитие специалистов и созидателей уже сегодня.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: `%s | unidoka.com`,
  },
  description: SITE_DESCRIPTION,
  alternates: {
    canonical: SITE_URL,
    languages: {
      ru: SITE_URL,
      en: `${SITE_URL}/en`,
      "x-default": SITE_URL,
    },
  },
  openGraph: {
    type: "website",
    locale: "ru_RU",
    alternateLocale: ["en_US"],
    url: SITE_URL,
    siteName: "Unidoka",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [`${SITE_URL}/og.jpg`],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [`${SITE_URL}/og.jpg`],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },
  icons: {
    // SVG pair - the browser picks one based on the user's OS theme.
    // Both files live in /public so Next.js serves them verbatim.
    icon: [
      { url: "/icon-light.svg", type: "image/svg+xml", media: "(prefers-color-scheme: light)" },
      { url: "/icon-dark.svg", type: "image/svg+xml", media: "(prefers-color-scheme: dark)" },
      // Legacy fallback for browsers that don't support SVG favicons
      // (old Safari <16, old Edge). Kept as .ico so those still get a mark.
      { url: "/favicon.ico", type: "image/x-icon" },
    ],
    // iOS home-screen icon - PNG only, iOS does not render SVG here.
    // Drop a 180×180 PNG at website/app/apple-icon.png and Next.js
    // auto-detects it; this line is only here so you know where to look.
    apple: [
      { url: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <link
          rel="alternate"
          type="text/plain"
          href="/llms.txt"
          title="LLM-friendly site summary"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "Organization",
                  "@id": `${SITE_URL}/#organization`,
                  name: "Unidoka",
                  url: SITE_URL,
                  logo: `${SITE_URL}/icon-light.svg`,
                  sameAs: ["https://t.me/unidoka", "https://github.com/unidoka"],
                },
                {
                  "@type": "WebSite",
                  "@id": `${SITE_URL}/#website`,
                  url: SITE_URL,
                  name: "Unidoka",
                  description: SITE_DESCRIPTION,
                  publisher: { "@id": `${SITE_URL}/#organization` },
                  inLanguage: ["ru", "en"],
                },
              ],
            }).replace(/</g, "\\u003c"),
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
try {
  var isEn = location.pathname === "/en" || location.pathname.indexOf("/en/") === 0;
  document.documentElement.lang = isEn ? "en" : "ru";
} catch (e) {}
`,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
try {
  const theme = localStorage.getItem("theme") || "system";
  const isDark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  if (isDark) document.documentElement.classList.add("dark");
} catch (e) {}
`,
          }}
        />
      </head>
      <body className={`${Geist.variable} font-sans antialiased`}>
        <ThemeProvider>
          <LanguageProvider>
            <UserProvider>
              <TooltipProvider>
                <ClientRootLayout>{children}</ClientRootLayout>
                <CookieConsent />
              </TooltipProvider>
            </UserProvider>
          </LanguageProvider>
        </ThemeProvider>
        <YandexMetrika />
        <ImageFallback />
      </body>
    </html>
  );
}
