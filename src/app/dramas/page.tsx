import React from "react";
import type { Metadata } from "next";
import HeroBanner from "@/components/HeroBanner";
import MediaRow from "@/components/MediaRow";
import {
  getIndianSerials,
  getRecentIndianSerials,
  getIndianCrimeShows,
  getIndianFantasyShows,
  getPakistaniDramas,
  getTopRatedPakistaniDramas,
  getRecentPakistaniDramas,
  getClassicPakistaniDramas,
} from "@/lib/tmdb";

export const metadata: Metadata = {
  title: "Indian & Pakistani Dramas",
  description:
    "Watch Indian TV serials and Pakistani dramas online on Stream Freak — daily soaps, romance, crime and the biggest Urdu drama hits.",
};

export default async function DramasPage() {
  const [
    pkTrending,
    pkTopRated,
    pkRecent,
    pkClassic,
    inSerials,
    inRecent,
    inCrime,
    inFantasy,
  ] = await Promise.all([
    getPakistaniDramas(1).catch(() => []),
    getTopRatedPakistaniDramas(1).catch(() => []),
    getRecentPakistaniDramas(1).catch(() => []),
    getClassicPakistaniDramas(1).catch(() => []),
    getIndianSerials(1).catch(() => []),
    getRecentIndianSerials(1).catch(() => []),
    getIndianCrimeShows(1).catch(() => []),
    getIndianFantasyShows(1).catch(() => []),
  ]);

  const heroPool = [...pkTopRated.slice(0, 3), ...inSerials.slice(0, 3)].filter(
    (item) => item.backdropPath
  );
  const heroItems = heroPool.length > 0 ? heroPool : [...pkTrending, ...inSerials];

  return (
    <div className="min-h-screen pb-16">
      <HeroBanner items={heroItems} />

      <div className="max-w-7xl 2xl:max-w-[1536px] 3xl:max-w-[1920px] 4xl:max-w-[2400px] mx-auto px-3 xs:px-4 sm:px-6 lg:px-8 3xl:px-12 -mt-4 xs:-mt-6 relative z-30 mb-6 xs:mb-8">
        <div className="glass-panel rounded-2xl p-4 flex items-center gap-2.5 overflow-x-auto no-scrollbar border border-white/10">
          <span className="text-xs uppercase font-bold text-emerald-400 shrink-0 mr-2">Jump to:</span>
          {[
            { href: "#pakistani", label: "Pakistani Dramas" },
            { href: "#indian", label: "Indian Serials" },
            { href: "#crime", label: "Crime & Thriller" },
            { href: "#classics", label: "Classics" },
          ].map((p) => (
            <a
              key={p.href}
              href={p.href}
              className="text-xs px-3.5 py-1.5 rounded-full bg-white/5 hover:bg-emerald-500/20 text-gray-300 hover:text-emerald-300 border border-white/10 shrink-0 transition"
            >
              {p.label}
            </a>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <div id="pakistani" className="scroll-mt-28">
          <MediaRow
            title="Trending Pakistani Dramas"
            subtitle="Urdu Drama"
            items={pkTrending}
            iconName="flame"
          />
        </div>

        <MediaRow
          title="Top Rated Pakistani Dramas"
          subtitle="Fan Favourites"
          items={pkTopRated}
          iconName="trophy"
        />

        <MediaRow
          title="New Pakistani Dramas"
          subtitle="Fresh Episodes"
          items={pkRecent}
          iconName="sparkles"
        />

        <div id="indian" className="scroll-mt-28">
          <MediaRow
            title="Popular Indian Serials"
            subtitle="Daily Soaps & Family Drama"
            items={inSerials}
            iconName="tv"
          />
        </div>

        <MediaRow
          title="Recent Indian Serials"
          subtitle="Latest Hindi Shows"
          items={inRecent}
          iconName="calendar"
        />

        <div id="crime" className="scroll-mt-28">
          <MediaRow
            title="Crime & Thriller Shows"
            subtitle="Edge Of Your Seat"
            items={inCrime}
            iconName="radio"
          />
        </div>

        <MediaRow
          title="Mythology & Fantasy"
          subtitle="Epic Stories"
          items={inFantasy}
          iconName="star"
        />

        <div id="classics" className="scroll-mt-28">
          <MediaRow
            title="Classic Pakistani Dramas"
            subtitle="Timeless Favourites"
            items={pkClassic}
            iconName="heart"
          />
        </div>
      </div>
    </div>
  );
}
