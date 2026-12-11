"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import { Bell, BellRing, Check, ExternalLink, Flame, Play, Sparkles, X } from "lucide-react";
import { AppNotification, fetchActiveNotifications } from "@/lib/notifications";
import { useAuth } from "@/context/AuthContext";
import { useWatchlist } from "@/context/WatchlistContext";
import { loadLocalRewards, recordAlertsOptInReward } from "@/lib/rewards";
import { isTvDevice } from "@/lib/device";

const SEEN_KEY = "sf_inbox_last_seen";
const REACTIONS_KEY = "sf_notif_reactions";

const TONE_DOT: Record<string, string> = {
  info: "bg-sky-400",
  success: "bg-emerald-400",
  warning: "bg-amber-400",
  urgent: "bg-rose-400",
};

function timeAgo(iso: string): string {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function NotificationBellInbox() {
  const router = useRouter();
  const { user } = useAuth();
  const { continueWatching, watchlist } = useWatchlist();

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"all" | "foryou" | "drops">("all");
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pushState, setPushState] = useState<"unknown" | "granted" | "prompt" | "denied">("unknown");
  const [showSettingsHint, setShowSettingsHint] = useState(false);
  const [reactions, setReactions] = useState<Record<string, string>>({});
  const [streakAtRisk, setStreakAtRisk] = useState<number>(0);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    const isNative = Capacitor.isNativePlatform();

    try {
      const saved = localStorage.getItem(REACTIONS_KEY);
      if (saved) setReactions(JSON.parse(saved));
    } catch {
      /* ignore */
    }

    const rewards = loadLocalRewards(user?.uid ?? null);
    if (rewards.streak >= 1 && rewards.lastActiveDate !== todayIso()) {
      setStreakAtRisk(rewards.streak);
    } else {
      setStreakAtRisk(0);
    }

    fetchActiveNotifications()
      .then((list) => {
        if (!active) return;
        const filtered = list.filter((n) => {
          const t = n.target_platform || "all";
          if (t === "android" && !isNative) return false;
          if (t === "web" && isNative) return false;
          return true;
        });
        setItems(filtered.slice(0, 15));

        try {
          const lastSeen = Number(localStorage.getItem(SEEN_KEY) || "0");
          const unread = filtered.filter((n) => new Date(n.created_at).getTime() > lastSeen).length;
          setUnreadCount(unread);
        } catch {
          setUnreadCount(filtered.length > 0 ? 1 : 0);
        }
      })
      .catch(() => {});

    if (isNative && !isTvDevice()) {
      import("@capacitor/push-notifications")
        .then(({ PushNotifications }) => PushNotifications.checkPermissions())
        .then((res) => {
          if (!active) return;
          if (res.receive === "granted") setPushState("granted");
          else if (res.receive === "denied") setPushState("denied");
          else setPushState("prompt");
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [user?.uid]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        setUnreadCount(0);
        try {
          localStorage.setItem(SEEN_KEY, String(Date.now()));
        } catch {
          /* ignore */
        }
      }
      return next;
    });
  };

  const handleEnablePush = async () => {
    if (!Capacitor.isNativePlatform()) return;
    try {
      const { PushNotifications } = await import("@capacitor/push-notifications");
      const req = await PushNotifications.requestPermissions();
      if (req.receive === "granted") {
        setPushState("granted");
        setShowSettingsHint(false);
        await PushNotifications.register();
        recordAlertsOptInReward(user?.uid ?? null);
      } else {
        setPushState("denied");
        setShowSettingsHint(true);
      }
    } catch {
      setShowSettingsHint(true);
    }
  };

  const handleOpenLink = (url: string) => {
    setOpen(false);
    const trimmed = url.trim();
    if (/^https?:\/\//i.test(trimmed)) {
      window.open(trimmed, "_blank", "noopener,noreferrer");
    } else {
      router.push(trimmed);
    }
  };

  const handleReact = (id: string, emoji: string) => {
    setReactions((prev) => {
      const next = { ...prev, [id]: prev[id] === emoji ? "" : emoji };
      try {
        localStorage.setItem(REACTIONS_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const latestWatch = continueWatching[0] ?? null;
  const watchlistPick = watchlist.find((w) => !latestWatch || String(w.id) !== String(latestWatch.id)) ?? null;
  const hasPersonalCards = Boolean(streakAtRisk > 0 || latestWatch || watchlistPick);
  const showPersonal = tab === "all" || tab === "foryou";
  const showDrops = tab === "all" || tab === "drops";

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={handleToggle}
        aria-label="Notifications"
        className="relative flex items-center justify-center p-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 hover:text-white transition cursor-pointer"
      >
        <Bell className="w-4 h-4 text-emerald-400" />
        {(unreadCount > 0 || streakAtRisk > 0 || pushState === "prompt" || pushState === "denied") && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow">
            {unreadCount > 0 ? (unreadCount > 9 ? "9+" : unreadCount) : "!"}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 sm:w-96 max-h-[78vh] bg-[#0e1118] border border-white/15 rounded-2xl shadow-2xl z-[70] flex flex-col overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.08]">
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-white">
                Alerts &amp; Drops
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close alerts"
              className="p-1 rounded-lg text-white/40 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center gap-1.5 px-3 py-2 bg-black/30 border-b border-white/[0.06]">
            {([
              { id: "all", label: "All" },
              { id: "foryou", label: "For You" },
              { id: "drops", label: "Drops & News" },
            ] as const).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                  tab === t.id
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/35"
                    : "text-white/50 hover:text-white hover:bg-white/5 border border-transparent"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Native Android Push Opt-In Nudge (+25 XP) */}
          {(pushState === "prompt" || pushState === "denied") && (
            <div className="p-3.5 bg-emerald-500/[0.08] border-b border-emerald-500/20 flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                    Never Miss New Drops (+25 XP)
                  </p>
                  <p className="text-[11px] text-white/60 leading-snug">
                    Turn on phone alerts for trending movies, dramas &amp; anime.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleEnablePush()}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold shrink-0 transition cursor-pointer"
                >
                  Enable
                </button>
              </div>
              {showSettingsHint && (
                <p className="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2.5 py-1.5">
                  Alerts were blocked earlier. Open <strong>Phone Settings → Apps → Stream Freak → Notifications → Allow</strong>.
                </p>
              )}
            </div>
          )}

          {pushState === "granted" && (
            <div className="px-4 py-1.5 bg-emerald-500/[0.05] border-b border-white/[0.06] flex items-center gap-1.5 text-[11px] text-emerald-300 font-medium">
              <Check className="w-3.5 h-3.5" />
              Phone push alerts are active
            </div>
          )}

          {/* Scrollable Feed */}
          <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
            {/* Personalized "For You" Smart Cards */}
            {showPersonal && streakAtRisk > 0 && (
              <div className="p-3.5 bg-amber-500/[0.06] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/35 flex items-center justify-center shrink-0">
                    <Flame className="w-4 h-4 text-amber-400" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-amber-200 truncate">
                      Keep your {streakAtRisk}-day streak alive!
                    </p>
                    <p className="text-[11px] text-white/60">
                      Watch any title today for +40 XP bonus.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenLink("/explore")}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-black text-[11px] font-bold shrink-0 cursor-pointer"
                >
                  Watch
                </button>
              </div>
            )}

            {showPersonal && latestWatch && (
              <button
                type="button"
                onClick={() =>
                  handleOpenLink(
                    `/watch?type=${latestWatch.mediaType}&id=${latestWatch.id}${
                      latestWatch.seasonNumber ? `&s=${latestWatch.seasonNumber}` : ""
                    }${latestWatch.episodeNumber ? `&e=${latestWatch.episodeNumber}` : ""}&play=true`
                  )
                }
                className="w-full text-left p-3.5 hover:bg-white/[0.03] transition flex items-center gap-3 cursor-pointer"
              >
                {latestWatch.posterPath ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={latestWatch.posterPath}
                    alt=""
                    className="w-10 h-14 rounded-lg object-cover border border-white/10 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-14 rounded-lg bg-emerald-500/15 flex items-center justify-center shrink-0">
                    <Play className="w-4 h-4 text-emerald-400" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    Jump Back In
                  </span>
                  <p className="text-xs font-bold text-white truncate">{latestWatch.title}</p>
                  <p className="text-[11px] text-white/55">
                    {latestWatch.mediaType === "movie"
                      ? "Pick up right where you left off"
                      : `Continue S${latestWatch.seasonNumber || 1} · Ep ${latestWatch.episodeNumber || 1}`}
                  </p>
                </div>
                <div className="w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                  <Play className="w-3.5 h-3.5 fill-current" />
                </div>
              </button>
            )}

            {showPersonal && watchlistPick && (
              <button
                type="button"
                onClick={() =>
                  handleOpenLink(`/watch?type=${watchlistPick.mediaType}&id=${watchlistPick.id}`)
                }
                className="w-full text-left p-3.5 hover:bg-white/[0.03] transition flex items-center gap-3 cursor-pointer"
              >
                {watchlistPick.posterPath ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={watchlistPick.posterPath}
                    alt=""
                    className="w-10 h-14 rounded-lg object-cover border border-white/10 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-14 rounded-lg bg-sky-500/15 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4 text-sky-400" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
                    Waiting On Your Watchlist
                  </span>
                  <p className="text-xs font-bold text-white truncate">{watchlistPick.title}</p>
                  <p className="text-[11px] text-white/55">Tap to start streaming in HD</p>
                </div>
              </button>
            )}

            {/* Admin Broadcasts & Drops */}
            {showDrops &&
              items.map((n) => (
                <div key={n.id} className="p-3.5 hover:bg-white/[0.02] transition space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${TONE_DOT[n.tone] || "bg-emerald-400"}`} />
                      <p className="text-xs font-bold text-white truncate">{n.title}</p>
                    </div>
                    <span className="text-[10px] text-white/35 shrink-0">{timeAgo(n.created_at)}</span>
                  </div>

                  {n.image_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={n.image_url}
                      alt=""
                      className="w-full h-28 object-cover rounded-xl border border-white/10"
                    />
                  )}

                  <p className="text-[11px] text-white/65 leading-relaxed">{n.message}</p>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    {n.cta_url ? (
                      <button
                        type="button"
                        onClick={() => handleOpenLink(n.cta_url!)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                      >
                        <span>{n.cta_label || "Open"}</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    ) : (
                      <span />
                    )}

                    <div className="flex items-center gap-1">
                      {["🔥", "👀", "❤️"].map((emoji) => {
                        const active = reactions[n.id] === emoji;
                        return (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => handleReact(n.id, emoji)}
                            className={`px-1.5 py-0.5 rounded-md text-xs transition cursor-pointer ${
                              active
                                ? "bg-emerald-500/25 border border-emerald-400/40 scale-110"
                                : "bg-white/[0.04] hover:bg-white/10 border border-transparent opacity-70 hover:opacity-100"
                            }`}
                          >
                            {emoji}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}

            {((tab === "foryou" && !hasPersonalCards) ||
              (tab === "drops" && items.length === 0) ||
              (tab === "all" && !hasPersonalCards && items.length === 0)) && (
              <div className="py-10 px-4 text-center text-xs text-white/45">
                You&apos;re all caught up! Watch a title or save to your Watchlist to unlock personalized alerts.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
