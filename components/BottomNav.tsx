"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sheet } from "./Sheet";
import { CardsIcon, HomeIcon, MapIcon, SearchIcon } from "./icons";
import { ProgressBar } from "./progress";

export type RoadmapLink = { slug: string; title: string; description: string; ids: string[] };

/** Phone-only tab bar: Home, Roadmaps (sheet), Search, Revise. Hidden on wide screens by CSS. */
export function BottomNav({ roadmaps }: { roadmaps: RoadmapLink[] }) {
  const path = usePathname() ?? "/";
  const section = path === "/" ? "home" : path.startsWith("/search") ? "search" : path.startsWith("/revise") ? "revise" : "roadmaps";
  const currentRoadmap = path.split("/")[1];
  return (
    <nav className="bottom-nav" aria-label="Main">
      <Link href="/" className={section === "home" ? "on" : undefined} aria-current={section === "home" ? "page" : undefined}>
        <HomeIcon />
        <span>Home</span>
      </Link>
      <Sheet label="Roadmaps" title="Roadmaps" icon={<MapIcon />} className={section === "roadmaps" ? "on" : undefined}>
        <ul className="sheet-list">
          {roadmaps.map((r) => (
            <li key={r.slug}>
              <Link href={`/${r.slug}/`} className={r.slug === currentRoadmap ? "active" : undefined}>
                <strong>{r.title}</strong>
                <ProgressBar ids={r.ids} />
              </Link>
            </li>
          ))}
        </ul>
      </Sheet>
      <Link href="/search/" className={section === "search" ? "on" : undefined} aria-current={section === "search" ? "page" : undefined}>
        <SearchIcon />
        <span>Search</span>
      </Link>
      <Link href="/revise/" className={section === "revise" ? "on" : undefined} aria-current={section === "revise" ? "page" : undefined}>
        <CardsIcon />
        <span>Revise</span>
      </Link>
    </nav>
  );
}
