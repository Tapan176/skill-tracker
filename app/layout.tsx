import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "highlight.js/styles/github-dark.css";
import "./globals.css";
import { ThemeToggle, themeScript } from "@/components/ThemeToggle";
import { InstallButton, ServiceWorker } from "@/components/pwa";

export const metadata: Metadata = {
  title: { default: "learnbook", template: "%s · learnbook" },
  description: "My personal learning roadmaps",
  robots: { index: false, follow: false },
  manifest: "/manifest.webmanifest",
  icons: { icon: "/favicon.png", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "learnbook", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f5f0" },
    { media: "(prefers-color-scheme: dark)", color: "#12141a" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <header className="site-header">
          <Link href="/" className="brand">
            <span className="brand-mark" aria-hidden>◆</span> learnbook
          </Link>
          <nav className="header-nav">
            <Link href="/search/">Search</Link>
            <Link href="/revise/">Revise</Link>
            <InstallButton />
            <ThemeToggle />
          </nav>
        </header>
        <main>{children}</main>
        <ServiceWorker />
      </body>
    </html>
  );
}
