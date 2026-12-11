"use client";

import React, { useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { Bookmark, CalendarClock, Check, ChevronLeft, ChevronRight } from "lucide-react";
import { MediaItem } from "@/types/media";
import { useWatchlist } from "@/context/WatchlistContext";

interface DroppingSoonRowProps {
  items: MediaItem[];
}

function getDaysUntil(releaseDate?: string): string {
  if (!releaseDate || !/^\d{4}-\d{2}-\d{2}$/.test(releaseDate)) return "Coming Soon";
  const target = new Date(`${releaseDate}T00:00:00Z`).getTime();
  if (Number.isNaN(target)) return "Coming Soon";
  const days = Math.ceil((target - Date.now()) / 86400000);
  if (days <= 0) return "Out Today";
  if (days === 1) return "Tomorrow";
  if (days <= 30) return `In ${days} days`;
  const d = new Date(target);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function DroppingSoonRow({ items }: DroppingSoonRowProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  const { isInWatchlist, toggleWatchlist } = useWatchlist();

  if (!items || items.length === 0) return null;

  const handleScroll = (direction: "left" | "right") => {
    if (!rowRef.current) return;
    const { scrollLeft, clientWidth } = rowRef.current;
    rowRef.current.scrollTo({
      left: direction === "left" ? scrollLeft - clientWidth * 0.75 : scrollLeft + clientWidth * 0.75,
      behavior: "smooth",
    });
  };

  return (
    <section className="relative w-full py-4 sm:py-6">
      <div className="max-w-7xl 2xl:max-w-[1536px] 3xl:max-w-[1920px] 4xl:max-w-[2400px] mx-auto px-3 xs:px-4 sm:px-6 lg:px-8 3xl:px-12">
        <div className="flex items-end justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-amber-400" />
              <span className="text-[11px] uppercase tracking-[0.2em] font-bold text-amber-400">
                Release Radar
              </span>
            </div>
            <h2 className="text-lg sm:text-2xl 3xl:text-3xl font-black tracking-tight text-white mt-0.5">
              Dropping Soon
            </h2>
          </div>

          <div className="hidden md:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleScroll("left")}
              aria-label="Scroll left"
              className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-white/75 hover:text-white transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleScroll("right")}
              aria-label="Scroll right"
              className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-white/75 hover:text-white transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          ref={rowRef}
          className="flex items-stretch gap-3.5 sm:gap-4 overflow-x-auto no-scrollbar pb-2 snap-x snap-mandatory"
        >
          {items.slice(0, 14).map((item) => {
            const saved = isInWatchlist(item.id);
            const bg = item.backdropPath || item.posterPath;
            const watchUrl = `/watch?type=${item.mediaType}&id=${item.anilistId || item.tmdbId || item.id}`;
            const chip = getDaysUntil(item.releaseDate);
            const fullDate =
              item.releaseDate && /^\d{4}-\d{2}-\d{2}$/.test(item.releaseDate)
                ? new Date(`${item.releaseDate}T00:00:00Z`).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })
                : "TBA";

            return (
              <div
                key={`soon-${item.mediaType}-${item.id}`}
                className="group relative w-64 sm:w-72 shrink-0 snap-start rounded-2xl overflow-hidden bg-[#10131c] border border-white/10 hover:border-amber-400/40 shadow-xl transition-all duration-300 hover:-translate-y-1 flex flex-col"
              >
                <Link href={watchUrl} className="relative aspect-video w-full block overflow-hidden bg-black">
                  {bg ? (
                    <Image
                      src={bg}
                      alt={item.title}
                      fill
                      sizes="288px"
                      className="object-cover transition-transform duration-500 group-hover:scale-105 opacity-85 group-hover:opacity-100"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-amber-950/40 to-black" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#10131c] via-black/20 to-transparent" />

                  <div className="absolute top-2.5 left-2.5">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/95 text-black text-[10px] font-black uppercase tracking-wide shadow-lg">
                      <CalendarClock className="w-3 h-3" />
                      {chip}
                    </span>
                  </div>
                </Link>

                <div className="p-3.5 flex items-center justify-between gap-2.5">
                  <Link href={watchUrl} className="min-w-0 flex-1">
                    <h3 className="text-xs sm:text-sm font-bold text-white truncate group-hover:text-amber-300 transition">
                      {item.title}
                    </h3>
                    <p className="text-[11px] text-white/45 mt-0.5">
                      {fullDate} · <span className="uppercase">{item.mediaType}</span>
                    </p>
                  </Link>

                  <button
                    type="button"
                    onClick={() => toggleWatchlist(item)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition shrink-0 cursor-pointer ${
                      saved
                        ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-300"
                        : "bg-white/[0.06] hover:bg-white/[0.12] border-white/10 text-white"
                    }`}
                  >
                    {saved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                    <span>{saved ? "Saved" : "Remind"}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
