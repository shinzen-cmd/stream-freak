"use client";

import React, { useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Flame, Play, Star } from "lucide-react";
import { MediaItem } from "@/types/media";

interface TopTenRowProps {
  items: MediaItem[];
}

export default function TopTenRow({ items }: TopTenRowProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  const topTen = items.slice(0, 10);

  if (topTen.length === 0) return null;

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
        {/* Header */}
        <div className="flex items-end justify-between gap-4 mb-4 sm:mb-5">
          <div>
            <div className="flex items-center gap-2">
              <Flame className="w-5 h-5 text-emerald-400" />
              <span className="text-[11px] uppercase tracking-[0.2em] font-bold text-emerald-400">
                Ranked Today
              </span>
            </div>
            <h2 className="text-lg sm:text-2xl 3xl:text-3xl font-black tracking-tight text-white mt-0.5">
              Top 10 on <span className="gradient-text">Stream Freak</span>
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

        {/* Ranked Cards Row */}
        <div
          ref={rowRef}
          className="flex items-end gap-4 sm:gap-5 overflow-x-auto no-scrollbar pb-3 pt-2 snap-x snap-mandatory"
        >
          {topTen.map((item, idx) => {
            const rank = idx + 1;
            const watchUrl = `/watch?type=${item.mediaType}&id=${item.anilistId || item.tmdbId || item.id}`;
            return (
              <Link
                key={`top10-${item.mediaType}-${item.id}`}
                href={watchUrl}
                className="group relative flex items-end shrink-0 snap-start pl-7 sm:pl-9"
              >
                {/* Giant Outlined Rank Number */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute -left-1 sm:-left-1.5 bottom-0 z-10 font-black leading-[0.82] tracking-tighter transition-transform duration-300 group-hover:scale-105"
                  style={{
                    fontSize: rank === 10 ? "5.2rem" : "6.2rem",
                    color: "#090a0f",
                    WebkitTextStroke: "2.5px rgba(52, 211, 153, 0.72)",
                    textShadow: "0 10px 28px rgba(0,0,0,0.85)",
                  }}
                >
                  {rank}
                </span>

                {/* Poster Card */}
                <div className="relative w-36 sm:w-44 md:w-48 aspect-[2/3] rounded-2xl overflow-hidden bg-[#12151f] border border-white/10 group-hover:border-emerald-400/50 shadow-xl shadow-black/60 transition-all duration-300 group-hover:-translate-y-1.5">
                  {item.posterPath ? (
                    <Image
                      src={item.posterPath}
                      alt={item.title}
                      fill
                      sizes="(max-width: 640px) 150px, 200px"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-white/40 p-3 text-center">
                      {item.title}
                    </div>
                  )}

                  {/* Gradient & Play Hover */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent opacity-80 group-hover:opacity-95 transition-opacity" />

                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <div className="w-11 h-11 rounded-full bg-emerald-500 text-black flex items-center justify-center shadow-lg shadow-emerald-500/40 scale-75 group-hover:scale-100 transition-transform">
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </div>
                  </div>

                  {/* Top Rating Pill */}
                  {item.voteAverage > 0 && (
                    <div className="absolute top-2 right-2 flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-md border border-amber-400/25 text-[10px] font-bold text-amber-300">
                      <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                      {item.voteAverage}
                    </div>
                  )}

                  {/* Bottom Title */}
                  <div className="absolute bottom-2.5 left-3 right-2.5">
                    <span className="inline-block text-[9px] font-bold uppercase tracking-wider text-emerald-300/90 mb-0.5">
                      {item.mediaType}
                    </span>
                    <h3 className="text-xs sm:text-sm font-bold text-white line-clamp-1 group-hover:text-emerald-300 transition">
                      {item.title}
                    </h3>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
