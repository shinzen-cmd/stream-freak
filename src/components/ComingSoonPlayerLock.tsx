"use client";

import React, { useEffect, useState } from "react";
import { Bookmark, CalendarClock, Check, Film, Lock } from "lucide-react";

interface ComingSoonPlayerLockProps {
  title: string;
  backdropPath: string | null;
  posterPath: string | null;
  releaseDate?: string;
  status?: string;
  isSaved: boolean;
  onToggleWatchlist: () => void;
  onWatchTrailer?: () => void;
  hasTrailer: boolean;
}

export function isTitleUnreleased(releaseDate?: string, status?: string): boolean {
  if (status && /NOT_YET_RELEASED|Planned|In Production|Post Production|Rumored/i.test(status)) {
    return true;
  }
  if (releaseDate && /^\d{4}-\d{2}-\d{2}$/.test(releaseDate)) {
    const ms = new Date(`${releaseDate}T00:00:00Z`).getTime();
    if (!Number.isNaN(ms) && ms > Date.now()) {
      return true;
    }
  }
  return false;
}

export default function ComingSoonPlayerLock({
  title,
  backdropPath,
  posterPath,
  releaseDate,
  status,
  isSaved,
  onToggleWatchlist,
  onWatchTrailer,
  hasTrailer,
}: ComingSoonPlayerLockProps) {
  const [countdown, setCountdown] = useState<{ d: number; h: number; m: number; s: number } | null>(null);

  useEffect(() => {
    if (!releaseDate || !/^\d{4}-\d{2}-\d{2}$/.test(releaseDate)) return;
    const target = new Date(`${releaseDate}T00:00:00Z`).getTime();
    if (Number.isNaN(target) || target <= Date.now()) return;

    const tick = () => {
      const diff = Math.max(0, target - Date.now());
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setCountdown({ d, h, m, s });
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [releaseDate]);

  const formattedDate =
    releaseDate && /^\d{4}-\d{2}-\d{2}$/.test(releaseDate)
      ? new Date(`${releaseDate}T00:00:00Z`).toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
        })
      : null;

  const bg = backdropPath || posterPath;

  return (
    <div className="relative w-full aspect-video rounded-xl sm:rounded-2xl overflow-hidden bg-[#07080d] border border-amber-500/25 shadow-2xl shadow-black/70 flex items-center justify-center p-5 sm:p-8 text-center">
      {bg && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={bg}
          alt={title}
          className="absolute inset-0 w-full h-full object-cover opacity-25 blur-sm scale-105"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-[#07080d] via-[#07080d]/75 to-[#07080d]/60" />

      <div className="relative z-10 max-w-md w-full flex flex-col items-center gap-3.5 sm:gap-4">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[11px] font-black uppercase tracking-wider">
          <Lock className="w-3.5 h-3.5" />
          Coming Soon
        </div>

        <div className="space-y-1">
          <h2 className="text-lg sm:text-2xl font-black text-white line-clamp-2">{title}</h2>
          <p className="text-xs sm:text-sm text-white/65 flex items-center justify-center gap-1.5">
            <CalendarClock className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              {formattedDate
                ? `Unlocks on ${formattedDate}`
                : status || "Not yet released — streaming unlocks on release day"}
            </span>
          </p>
        </div>

        {countdown && (
          <div className="grid grid-cols-4 gap-2 sm:gap-3 w-full max-w-xs">
            {[
              { label: "Days", val: countdown.d },
              { label: "Hours", val: countdown.h },
              { label: "Mins", val: countdown.m },
              { label: "Secs", val: countdown.s },
            ].map((u) => (
              <div
                key={u.label}
                className="rounded-xl bg-black/60 border border-white/10 py-2 px-1 backdrop-blur-md"
              >
                <div className="text-base sm:text-xl font-black font-mono text-emerald-400">
                  {String(u.val).padStart(2, "0")}
                </div>
                <div className="text-[9px] uppercase tracking-wider text-white/45 font-semibold">
                  {u.label}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onToggleWatchlist}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              isSaved
                ? "bg-emerald-500/20 border border-emerald-400/40 text-emerald-300"
                : "bg-emerald-600 hover:bg-emerald-500 text-white"
            }`}
          >
            {isSaved ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
            {isSaved ? "Saved to Watchlist" : "Save & Remind Me"}
          </button>

          {hasTrailer && onWatchTrailer && (
            <button
              type="button"
              onClick={onWatchTrailer}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs sm:text-sm font-semibold transition cursor-pointer"
            >
              <Film className="w-4 h-4 text-amber-400" />
              Watch Trailer
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
