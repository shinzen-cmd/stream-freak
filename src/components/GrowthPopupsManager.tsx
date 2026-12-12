"use client";

import React, { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  Check,
  Clock,
  Copy,
  Gift,
  Lock,
  MessageCircle,
  Share2,
  Unlock,
  X,
  Zap,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  fetchPopupConfigs,
  ShareUnlockConfig,
  WhatsNewConfig,
} from "@/lib/popupConfigs";
import {
  isSecretCinemaActive,
  isSecretCinemaUnlocked,
  recordShareUnlockReward,
  setSecretCinemaActive,
} from "@/lib/rewards";

const WHATS_NEW_SEEN_KEY = "sf_whats_new_seen_version";
const SHARE_DISMISSED_AT_KEY = "sf_share_unlock_dismissed_at";

const TAG_STYLES = [
  "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  "bg-sky-500/15 text-sky-300 border-sky-500/30",
  "bg-amber-500/15 text-amber-300 border-amber-500/30",
  "bg-violet-500/15 text-violet-300 border-violet-500/30",
  "bg-rose-500/15 text-rose-300 border-rose-500/30",
];

export default function GrowthPopupsManager() {
  const pathname = usePathname();
  const { user } = useAuth();

  const [whatsNewCfg, setWhatsNewCfg] = useState<WhatsNewConfig | null>(null);
  const [shareCfg, setShareCfg] = useState<ShareUnlockConfig | null>(null);

  const [showWhatsNew, setShowWhatsNew] = useState(false);
  const [whatsNewRemaining, setWhatsNewRemaining] = useState(0);
  const [whatsNewPaused, setWhatsNewPaused] = useState(false);

  const [showShareModal, setShowShareModal] = useState(false);
  const [shareUnlockedNow, setShareUnlockedNow] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [neonGlowActive, setNeonGlowActive] = useState(false);

  // Sync Secret Neon Cinema ambient glow state
  useEffect(() => {
    setNeonGlowActive(isSecretCinemaActive());
    const onChanged = () => setNeonGlowActive(isSecretCinemaActive());
    window.addEventListener("sf:secret-cinema-changed", onChanged);
    return () => window.removeEventListener("sf:secret-cinema-changed", onChanged);
  }, []);

  // Load both popup configs from Supabase
  useEffect(() => {
    let alive = true;
    fetchPopupConfigs()
      .then((bundle) => {
        if (!alive) return;
        setWhatsNewCfg(bundle.whatsNew);
        setShareCfg(bundle.shareUnlock);
      })
      .catch(() => {
        /* ignore */
      });
    return () => {
      alive = false;
    };
  }, []);

  // Decide whether to show What's New popup
  useEffect(() => {
    if (!whatsNewCfg || !whatsNewCfg.enabled) return;
    if (pathname === "/dashboard" || pathname === "/login") return;

    if (whatsNewCfg.expiresAt) {
      const exp = new Date(whatsNewCfg.expiresAt).getTime();
      if (!Number.isNaN(exp) && Date.now() > exp) return;
    }

    try {
      const seenVersion = localStorage.getItem(WHATS_NEW_SEEN_KEY);
      if (seenVersion === whatsNewCfg.versionKey) return;
    } catch {
      /* ignore */
    }

    const timer = window.setTimeout(() => {
      setWhatsNewRemaining(whatsNewCfg.durationSeconds);
      setShowWhatsNew(true);
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [whatsNewCfg, pathname]);

  const dismissWhatsNew = useCallback(() => {
    setShowWhatsNew(false);
    if (whatsNewCfg) {
      try {
        localStorage.setItem(WHATS_NEW_SEEN_KEY, whatsNewCfg.versionKey);
      } catch {
        /* ignore */
      }
    }
  }, [whatsNewCfg]);

  // Countdown timer for What's New popup
  useEffect(() => {
    if (!showWhatsNew || !whatsNewCfg || whatsNewCfg.durationSeconds <= 0 || whatsNewPaused) {
      return;
    }
    if (whatsNewRemaining <= 0) {
      dismissWhatsNew();
      return;
    }
    const t = window.setTimeout(() => {
      setWhatsNewRemaining((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(t);
  }, [showWhatsNew, whatsNewCfg, whatsNewRemaining, whatsNewPaused, dismissWhatsNew]);

  // Decide whether to show Share & Unlock popup (never overlaps What's New)
  useEffect(() => {
    if (!shareCfg || !shareCfg.enabled || showWhatsNew) return;
    if (pathname === "/dashboard" || pathname === "/login") return;
    if (isSecretCinemaUnlocked()) return;

    try {
      const lastDismissed = Number(localStorage.getItem(SHARE_DISMISSED_AT_KEY) || "0");
      if (lastDismissed > 0) {
        const cooldownMs = shareCfg.cooldownHours * 3600 * 1000;
        if (Date.now() - lastDismissed < cooldownMs) return;
      }
    } catch {
      /* ignore */
    }

    const timer = window.setTimeout(() => {
      if (!isSecretCinemaUnlocked()) {
        setShowShareModal(true);
      }
    }, shareCfg.delaySeconds * 1000);

    return () => window.clearTimeout(timer);
  }, [shareCfg, showWhatsNew, pathname]);

  const dismissShareModal = useCallback(() => {
    setShowShareModal(false);
    setShareUnlockedNow(false);
    try {
      localStorage.setItem(SHARE_DISMISSED_AT_KEY, String(Date.now()));
    } catch {
      /* ignore */
    }
  }, []);

  const completeUnlock = useCallback(() => {
    if (!shareCfg) return;
    recordShareUnlockReward(user?.uid ?? null, shareCfg.xpReward);
    setShareUnlockedNow(true);
    setNeonGlowActive(true);
  }, [shareCfg, user?.uid]);

  const handleNativeShare = async () => {
    if (!shareCfg) return;
    const text = shareCfg.shareMessage;
    const url = shareCfg.shareUrl || "https://streamfreak.xyz";

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "Stream Freak",
          text,
          url,
        });
        completeUnlock();
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") {
          return;
        }
      }
    }

    // Fallback: copy invite text + link
    await handleCopyShareLink();
  };

  const handleWhatsAppShare = () => {
    if (!shareCfg) return;
    const fullText = `${shareCfg.shareMessage} ${shareCfg.shareUrl || "https://streamfreak.xyz"}`.trim();
    const waUrl = `https://wa.me/?text=${encodeURIComponent(fullText)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
    completeUnlock();
  };

  const handleCopyShareLink = async () => {
    if (!shareCfg) return;
    const fullText = `${shareCfg.shareMessage} ${shareCfg.shareUrl || "https://streamfreak.xyz"}`.trim();
    try {
      await navigator.clipboard.writeText(fullText);
    } catch {
      /* ignore */
    }
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
    completeUnlock();
  };

  // Allow users to open Share & Unlock manually from elsewhere via custom event
  useEffect(() => {
    const onOpenShare = () => {
      if (shareCfg) {
        setShareUnlockedNow(isSecretCinemaUnlocked());
        setShowShareModal(true);
      }
    };
    window.addEventListener("sf:open-share-unlock", onOpenShare);
    return () => window.removeEventListener("sf:open-share-unlock", onOpenShare);
  }, [shareCfg]);

  const isDashboardOrLogin = pathname === "/dashboard" || pathname === "/login";

  return (
    <>
      {/* Secret Neon Cinema Ambient Glow (unlocked via Share & Unlock) */}
      {neonGlowActive && !isDashboardOrLogin && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[35] overflow-hidden"
        >
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-emerald-400 via-cyan-400 to-violet-500 shadow-[0_0_18px_rgba(16,185,129,0.8)]" />
          <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[70vw] h-32 rounded-full bg-emerald-500/10 blur-3xl" />
        </div>
      )}

      {/* 1. WHAT'S NEW TIMED POPUP */}
      {showWhatsNew && whatsNewCfg && !isDashboardOrLogin && (
        <div
          className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fade-in"
          onClick={dismissWhatsNew}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            onMouseEnter={() => setWhatsNewPaused(true)}
            onMouseLeave={() => setWhatsNewPaused(false)}
            onTouchStart={() => setWhatsNewPaused(true)}
            className="relative w-full max-w-lg rounded-3xl bg-[#0d1018] border border-emerald-500/30 shadow-2xl shadow-emerald-950/50 overflow-hidden"
          >
            {/* Timed countdown progress bar */}
            {whatsNewCfg.durationSeconds > 0 && (
              <div className="h-1 w-full bg-white/10">
                <div
                  className="h-full bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 transition-all duration-1000 ease-linear"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, (whatsNewRemaining / whatsNewCfg.durationSeconds) * 100)
                    )}%`,
                  }}
                />
              </div>
            )}

            <div className="p-5 sm:p-6 space-y-4">
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      {whatsNewCfg.badge}
                    </span>
                    {whatsNewCfg.durationSeconds > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.06] text-[10px] font-semibold text-white/60">
                        <Clock className="w-3 h-3 text-emerald-400" />
                        {whatsNewPaused ? "Paused" : `${whatsNewRemaining}s`}
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">
                    {whatsNewCfg.title}
                  </h2>
                  {whatsNewCfg.subtitle && (
                    <p className="text-xs sm:text-sm text-white/60 leading-relaxed">
                      {whatsNewCfg.subtitle}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={dismissWhatsNew}
                  aria-label="Close What's New"
                  className="p-1.5 rounded-xl bg-white/[0.06] hover:bg-white/15 text-white/60 hover:text-white transition cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Feature & Control Highlights */}
              <div className="space-y-2.5 max-h-[52vh] overflow-y-auto pr-1">
                {whatsNewCfg.highlights.map((item, idx) => (
                  <div
                    key={`${item.title}-${idx}`}
                    className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.07] hover:border-emerald-500/25 transition"
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${
                          TAG_STYLES[idx % TAG_STYLES.length]
                        }`}
                      >
                        {item.tag}
                      </span>
                      <h3 className="text-xs sm:text-sm font-bold text-white">{item.title}</h3>
                    </div>
                    <p className="text-[11px] sm:text-xs text-white/60 leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>

              {/* Footer CTA */}
              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-[11px] text-white/40">
                  {whatsNewCfg.durationSeconds > 0
                    ? whatsNewPaused
                      ? "Timer paused while reading"
                      : `Closes automatically in ${whatsNewRemaining}s`
                    : "Stream Freak Update"}
                </span>
                <button
                  type="button"
                  onClick={dismissWhatsNew}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold shadow-lg shadow-emerald-600/20 transition cursor-pointer"
                >
                  {whatsNewCfg.ctaLabel}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. SHARE & UNLOCK SECRET FEATURE + XP POPUP */}
      {showShareModal && shareCfg && !isDashboardOrLogin && (
        <div
          className="fixed inset-0 z-[66] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in"
          onClick={dismissShareModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-3xl bg-gradient-to-b from-[#111521] to-[#0a0c12] border border-amber-400/30 shadow-2xl shadow-amber-950/40 overflow-hidden"
          >
            <div className="h-1.5 w-full bg-gradient-to-r from-amber-400 via-emerald-400 to-cyan-400" />

            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500/25 to-emerald-500/20 border border-amber-400/35 flex items-center justify-center shrink-0">
                    {shareUnlockedNow ? (
                      <Unlock className="w-5 h-5 text-emerald-300" />
                    ) : (
                      <Gift className="w-5 h-5 text-amber-300" />
                    )}
                  </div>
                  <div>
                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                      <Zap className="w-3 h-3" />
                      {shareUnlockedNow ? "Secret Perk Unlocked" : `Limited Perk • +${shareCfg.xpReward} XP`}
                    </span>
                    <h2 className="text-base sm:text-lg font-black text-white leading-tight mt-0.5">
                      {shareUnlockedNow ? "You're Officially an Insider!" : shareCfg.title}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={dismissShareModal}
                  aria-label="Close Share Popup"
                  className="p-1.5 rounded-xl bg-white/[0.06] hover:bg-white/15 text-white/60 hover:text-white transition cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {!shareUnlockedNow ? (
                <>
                  <p className="text-xs sm:text-sm text-white/65 leading-relaxed">
                    {shareCfg.subtitle}
                  </p>

                  {/* Secret Vault Preview Card */}
                  <div className="p-3.5 rounded-2xl bg-amber-500/[0.07] border border-amber-400/25 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-200">
                        <Lock className="w-3.5 h-3.5 text-amber-400" />
                        {shareCfg.secretFeatureName}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-[10px] font-black text-emerald-300">
                        +{shareCfg.xpReward} XP
                      </span>
                    </div>
                    <p className="text-[11px] text-white/60 leading-relaxed">
                      {shareCfg.secretFeatureDesc}
                    </p>
                  </div>

                  {/* Share Actions */}
                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleNativeShare()}
                      className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-black text-sm font-black shadow-lg shadow-emerald-600/25 transition cursor-pointer"
                    >
                      <Share2 className="w-4 h-4" />
                      Share Stream Freak &amp; Unlock Now
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleWhatsAppShare}
                        className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-bold transition cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        WhatsApp
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopyShareLink()}
                        className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/10 text-white text-xs font-bold transition cursor-pointer"
                      >
                        {copiedLink ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedLink ? "Copied!" : "Copy Invite"}
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={dismissShareModal}
                    className="w-full text-center text-[11px] text-white/40 hover:text-white/65 transition cursor-pointer pt-0.5"
                  >
                    Maybe later
                  </button>
                </>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 space-y-2 text-center">
                    <p className="text-sm font-bold text-emerald-300">
                      +{shareCfg.xpReward} XP + Secret Insider Badge Claimed!
                    </p>
                    <p className="text-xs text-white/65">
                      {shareCfg.secretFeatureName} is now active on your device.
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10">
                    <span className="text-xs font-semibold text-white">Neon Cinema Ambient Glow</span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !neonGlowActive;
                        setSecretCinemaActive(next);
                        setNeonGlowActive(next);
                      }}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                        neonGlowActive
                          ? "bg-emerald-500 text-black"
                          : "bg-white/10 text-white/70"
                      }`}
                    >
                      {neonGlowActive ? "ON" : "OFF"}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={dismissShareModal}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold transition cursor-pointer"
                  >
                    Awesome, Back to Watching
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
