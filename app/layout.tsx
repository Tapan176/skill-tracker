import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "highlight.js/styles/github-dark.css";
import "./globals.css";
import { ThemeToggle, themeScript } from "@/components/ThemeToggle";
import { InstallButton, ServiceWorker } from "@/components/pwa";
import { BottomNav } from "@/components/BottomNav";
import { loadContent } from "@/lib/content";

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
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const roadmaps = loadContent().roadmaps.map((r) => ({
    slug: r.slug,
    title: r.meta.title,
    description: r.meta.description,
    ids: [...r.topics.values()].filter((t) => !t.meta.draft).map((t) => `${r.slug}/${t.slug}`),
  }));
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
            <Link href="/search/" className="wide-only">Search</Link>
            <Link href="/revise/" className="wide-only">Revise</Link>
            <InstallButton />
            <ThemeToggle />
          </nav>
        </header>
        <main>{children}</main>
        <BottomNav roadmaps={roadmaps} />
        <ServiceWorker />
      </body>
    </html>
  );
}
