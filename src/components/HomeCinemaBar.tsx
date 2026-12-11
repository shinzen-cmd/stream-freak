"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Award, Flame, Radio, Trophy, ArrowRight } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  DEFAULT_REWARDS,
  UserRewards,
  getLevelInfo,
  loadLocalRewards,
  syncRewardsFromCloud,
} from "@/lib/rewards";

export default function HomeCinemaBar() {
  const { user } = useAuth();
  const [rewards, setRewards] = useState<UserRewards>(DEFAULT_REWARDS);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const uid = user?.uid ?? null;
    setRewards(loadLocalRewards(uid));
    if (uid) {
      void syncRewardsFromCloud(uid).then(setRewards);
    }

    const onUpdate = (e: Event) => {
      const detail = (e as CustomEvent<UserRewards>).detail;
      if (detail) setRewards(detail);
    };
    window.addEventListener("sf:rewards-updated", onUpdate);
    return () => window.removeEventListener("sf:rewards-updated", onUpdate);
  }, [user?.uid]);

  if (!mounted) return null;

  const lvl = getLevelInfo(rewards.xp);
  const badgeCount = new Set([...rewards.badges, ...rewards.specialBadges]).size;

  return (
    <section className="max-w-7xl 2xl:max-w-[1536px] 3xl:max-w-[1920px] 4xl:max-w-[2400px] mx-auto px-3 xs:px-4 sm:px-6 lg:px-8 3xl:px-12 -mt-4 xs:-mt-6 relative z-30 mb-6 sm:mb-8">
      <div className="rounded-2xl bg-[#0c0f17]/90 backdrop-blur-2xl border border-white/[0.09] shadow-2xl shadow-black/50 px-4 py-3 sm:px-5 sm:py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Left: Live Rank, XP Bar & Streak */}
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500/25 to-teal-500/10 border border-emerald-500/35 flex items-center justify-center shrink-0 shadow-inner">
            <Trophy className="w-5 h-5 text-emerald-400" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="text-[11px] font-black uppercase tracking-wider text-emerald-400">
                Lv.{lvl.level}
              </span>
              <span className="text-xs sm:text-sm font-bold text-white truncate">
                {lvl.title}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/25 text-[10px] font-bold text-amber-300">
                <Flame className="w-3 h-3 text-amber-400" />
                {rewards.streak}d streak
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-white/45">
                <Award className="w-3.5 h-3.5 text-emerald-400/80" />
                {badgeCount} {badgeCount === 1 ? "badge" : "badges"}
              </span>
            </div>

            <div className="flex items-center gap-2.5 mt-1.5">
              <div className="h-1.5 w-32 sm:w-44 rounded-full bg-white/[0.07] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-300 transition-all duration-500"
                  style={{ width: `${Math.max(6, lvl.progress)}%` }}
                />
              </div>
              <span className="text-[10px] font-semibold text-white/45 whitespace-nowrap">
                {rewards.xp} XP
                {lvl.nextXp ? ` / ${lvl.nextXp}` : " · MAX"}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Sleek Quick Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/watchlist"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-xs font-semibold text-white/80 hover:text-white transition"
          >
            <Award className="w-3.5 h-3.5 text-emerald-400" />
            <span>Badges</span>
          </Link>

          <Link
            href="/party"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-600/20 transition group"
          >
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            <span>Host Watch Party</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>
      </div>
    </section>
  );
}
