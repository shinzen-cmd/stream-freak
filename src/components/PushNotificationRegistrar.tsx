"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import { Bell, BellRing, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { isTvDevice } from "@/lib/device";
import { recordAlertsOptInReward } from "@/lib/rewards";

interface ForegroundToast {
  title: string;
  body: string;
  url?: string;
  image?: string;
}

const CHANNEL_ID = "stream_freak_general";
const TOKEN_STORAGE_KEY = "sf_fcm_token";
const PROMPT_DISMISS_KEY = "sf_notif_prompt_dismissed_at";

async function savePushTokenToSupabase(token: string, userId: string | null) {
  try {
    const platform = Capacitor.getPlatform();
    const { error } = await supabase.from("push_tokens").upsert(
      {
        token,
        user_id: userId,
        platform,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "token" }
    );
    if (error) {
      console.warn("[Push] Failed to upsert token:", error.message);
    }
  } catch (err) {
    console.warn("[Push] Token save error:", err);
  }
}

function wasRecentlyDismissed(hours: number): boolean {
  try {
    const raw = Number(localStorage.getItem(PROMPT_DISMISS_KEY) || "0");
    return raw > 0 && Date.now() - raw < hours * 3600 * 1000;
  } catch {
    return false;
  }
}

export default function PushNotificationRegistrar() {
  const router = useRouter();
  const { user } = useAuth();
  const [toast, setToast] = useState<ForegroundToast | null>(null);
  const [showOptInBanner, setShowOptInBanner] = useState(false);
  const [settingsHint, setSettingsHint] = useState(false);
  const initializedRef = useRef(false);
  const userIdRef = useRef<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Keep latest user id and re-link stored token when user signs in/out
  useEffect(() => {
    const uid = user?.uid ?? null;
    userIdRef.current = uid;
    if (!Capacitor.isNativePlatform() || isTvDevice()) return;
    try {
      const savedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (savedToken) {
        void savePushTokenToSupabase(savedToken, uid);
      }
    } catch {
      /* ignore storage errors */
    }
  }, [user?.uid]);

  useEffect(() => {
    if (initializedRef.current) return;
    if (isTvDevice()) return;
    initializedRef.current = true;

    // Web browser soft prompt so web users are also asked for notification permission
    if (!Capacitor.isNativePlatform()) {
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "default" &&
        !wasRecentlyDismissed(168)
      ) {
        const t = window.setTimeout(() => setShowOptInBanner(true), 3500);
        return () => window.clearTimeout(t);
      }
      return;
    }

    let cleanupFns: Array<() => Promise<void>> = [];
    let startTimer: number | null = null;

    const setup = async () => {
      try {
        const { PushNotifications } = await import("@capacitor/push-notifications");

        // Create high-priority Android notification channel (Android 8+)
        try {
          await PushNotifications.createChannel({
            id: CHANNEL_ID,
            name: "Stream Freak Alerts",
            description: "New drops, episodes, and important updates from Stream Freak",
            importance: 5,
            visibility: 1,
            sound: "default",
            vibration: true,
          });
        } catch {
          /* createChannel is Android-only; ignore elsewhere */
        }

        const permStatus = await PushNotifications.checkPermissions();
        let receive = permStatus.receive;

        // Always trigger the OS permission prompt whenever not yet granted
        if (receive !== "granted") {
          const req = await PushNotifications.requestPermissions();
          receive = req.receive;
        }

        if (receive !== "granted") {
          if (!wasRecentlyDismissed(24)) {
            setShowOptInBanner(true);
          }
          return;
        }

        const regListener = await PushNotifications.addListener("registration", async (token) => {
          if (!token?.value) return;
          try {
            localStorage.setItem(TOKEN_STORAGE_KEY, token.value);
          } catch {
            /* ignore */
          }
          await savePushTokenToSupabase(token.value, userIdRef.current);
        });

        const errListener = await PushNotifications.addListener("registrationError", (err) => {
          console.warn("[Push] Registration error:", err);
        });

        const recvListener = await PushNotifications.addListener("pushNotificationReceived", (notification) => {
          const data = (notification.data ?? {}) as Record<string, string | undefined>;
          const title = notification.title || data.title || "Stream Freak";
          const body = notification.body || data.body || "";
          const url = data.url || data.cta_url;
          const image = data.image;
          if (!title && !body) return;

          setToast({ title, body, url, image });
          if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
          toastTimerRef.current = window.setTimeout(() => setToast(null), 6500);
        });

        const tapListener = await PushNotifications.addListener("pushNotificationActionPerformed", (action) => {
          const data = (action.notification?.data ?? {}) as Record<string, string | undefined>;
          const url = data.url || data.cta_url;
          if (!url) return;
          if (url.startsWith("/")) {
            router.push(url);
          } else if (/^https?:\/\//i.test(url)) {
            window.open(url, "_blank", "noopener,noreferrer");
          }
        });

        cleanupFns = [
          () => regListener.remove(),
          () => errListener.remove(),
          () => recvListener.remove(),
          () => tapListener.remove(),
        ];

        await PushNotifications.register();
      } catch (err) {
        console.warn("[Push] Setup skipped:", err);
      }
    };

    // Short delay ensures the Capacitor native bridge & Android Activity are fully ready
    startTimer = window.setTimeout(() => {
      void setup();
    }, 1200);

    return () => {
      if (startTimer) window.clearTimeout(startTimer);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      cleanupFns.forEach((fn) => void fn());
    };
  }, [router]);

  const handleDismissBanner = () => {
    setShowOptInBanner(false);
    try {
      localStorage.setItem(PROMPT_DISMISS_KEY, String(Date.now()));
    } catch {
      /* ignore */
    }
  };

  const handleAllowClick = async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        const { PushNotifications } = await import("@capacitor/push-notifications");
        const req = await PushNotifications.requestPermissions();
        if (req.receive === "granted") {
          setShowOptInBanner(false);
          setSettingsHint(false);
          await PushNotifications.register();
          recordAlertsOptInReward(user?.uid ?? null);
          return;
        }
        setSettingsHint(true);
      } catch {
        setSettingsHint(true);
      }
      return;
    }

    if (typeof window !== "undefined" && "Notification" in window) {
      try {
        const perm = await Notification.requestPermission();
        if (perm === "granted") {
          recordAlertsOptInReward(user?.uid ?? null);
        }
        setShowOptInBanner(false);
      } catch {
        setShowOptInBanner(false);
      }
    }
  };

  const handleOpenToast = () => {
    if (!toast) return;
    const url = toast.url;
    setToast(null);
    if (!url) return;
    if (url.startsWith("/")) {
      router.push(url);
    } else if (/^https?:\/\//i.test(url)) {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <>
      {toast && (
        <div className="fixed top-[calc(env(safe-area-inset-top,0px)+12px)] left-3 right-3 z-[90] flex justify-center pointer-events-none">
          <div
            onClick={toast.url ? handleOpenToast : undefined}
            className={`pointer-events-auto w-full max-w-md rounded-2xl bg-[#111520]/95 backdrop-blur-xl border border-emerald-500/30 shadow-2xl p-3.5 flex items-start gap-3 ${
              toast.url ? "cursor-pointer hover:border-emerald-400/50 transition" : ""
            }`}
          >
            {toast.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={toast.image}
                alt=""
                className="w-12 h-12 rounded-xl object-cover border border-white/15 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4 text-emerald-400" />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-white truncate">{toast.title}</p>
              {toast.body && <p className="text-xs text-white/70 line-clamp-2 mt-0.5">{toast.body}</p>}
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={(e) => {
                e.stopPropagation();
                setToast(null);
              }}
              className="p-1 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {showOptInBanner && (
        <div className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+5.25rem)] md:bottom-5 right-3 left-3 md:left-auto z-[75] flex justify-center md:justify-end pointer-events-none">
          <div className="pointer-events-auto w-full max-w-sm rounded-2xl bg-[#0e121b]/95 backdrop-blur-xl border border-emerald-500/35 shadow-2xl p-4 flex flex-col gap-2.5">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/35 flex items-center justify-center shrink-0">
                <BellRing className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-white">Enable Stream Freak Alerts (+25 XP)</p>
                <p className="text-[11px] text-white/60 leading-snug mt-0.5">
                  Get instant alerts for trending movies, new anime episodes &amp; drama drops.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDismissBanner}
                aria-label="Dismiss"
                className="p-1 rounded-lg text-white/40 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {settingsHint && (
              <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2.5 py-1.5">
                Open <strong>Phone Settings → Apps → Stream Freak → Notifications → Allow</strong>.
              </p>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleDismissBanner}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white/55 hover:text-white transition cursor-pointer"
              >
                Not now
              </button>
              <button
                type="button"
                onClick={() => void handleAllowClick()}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition cursor-pointer"
              >
                Allow Alerts
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
