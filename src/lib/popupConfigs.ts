import { supabase } from "@/lib/supabase";

export const WHATS_NEW_BADGE_KEY = "__sf_cfg:whats_new";
export const SHARE_UNLOCK_BADGE_KEY = "__sf_cfg:share_unlock";

export interface WhatsNewHighlight {
  tag: string;
  title: string;
  detail: string;
}

export interface WhatsNewConfig {
  enabled: boolean;
  versionKey: string;
  badge: string;
  title: string;
  subtitle: string;
  durationSeconds: number;
  expiresAt: string | null;
  ctaLabel: string;
  highlights: WhatsNewHighlight[];
}

export interface ShareUnlockConfig {
  enabled: boolean;
  title: string;
  subtitle: string;
  xpReward: number;
  secretFeatureName: string;
  secretFeatureDesc: string;
  shareMessage: string;
  shareUrl: string;
  delaySeconds: number;
  cooldownHours: number;
}

export interface PopupConfigsBundle {
  whatsNew: WhatsNewConfig;
  shareUnlock: ShareUnlockConfig;
}

export const DEFAULT_WHATS_NEW_CONFIG: WhatsNewConfig = {
  enabled: true,
  versionKey: "v2.1",
  badge: "What's New",
  title: "Fresh Upgrades Just Dropped",
  subtitle: "Quick look at the new features & controls built to level up your stream.",
  durationSeconds: 14,
  expiresAt: null,
  ctaLabel: "Got It, Let's Watch",
  highlights: [
    {
      tag: "Watch Party",
      title: "Phone-to-Phone Watch Together",
      detail: "Open Party, pick any movie, drama, or anime inside the room, and watch together in fullscreen with live chat & reactions.",
    },
    {
      tag: "Dramas",
      title: "Pakistani & Indian Dramas Hub",
      detail: "Stream hit drama serials with instant playback and smart search that finds titles even with typos.",
    },
    {
      tag: "Rewards",
      title: "XP, Daily Streaks & Badges",
      detail: "Earn XP every time you watch, host a party, or keep your streak alive — check your rank in your Profile Menu.",
    },
    {
      tag: "Controls",
      title: "Instant Server & Audio Tips",
      detail: "Switch servers in one tap below any player. For Hindi or Urdu dubs on VidRock, tap the Cloud icon inside the player.",
    },
  ],
};

export const DEFAULT_SHARE_UNLOCK_CONFIG: ShareUnlockConfig = {
  enabled: true,
  title: "Unlock Secret Neon Cinema + Bonus XP",
  subtitle: "Share Stream Freak with one friend to unlock a hidden visual mode, an exclusive Insider badge, and instant bonus XP.",
  xpReward: 150,
  secretFeatureName: "Secret Neon Cinema Glow + Insider Badge",
  secretFeatureDesc: "Activates the exclusive Neon Cinema ambient glow across Stream Freak and permanently unlocks the Secret Insider badge on your profile.",
  shareMessage: "Watch HD Movies, Dramas, Anime & Phone Watch Parties free on Stream Freak!",
  shareUrl: "https://streamfreak.xyz",
  delaySeconds: 20,
  cooldownHours: 24,
};

export function mergeWhatsNewConfig(raw: unknown): WhatsNewConfig {
  if (!raw || typeof raw !== "object") return DEFAULT_WHATS_NEW_CONFIG;
  const obj = raw as Partial<WhatsNewConfig>;
  return {
    enabled: obj.enabled !== false,
    versionKey: String(obj.versionKey || DEFAULT_WHATS_NEW_CONFIG.versionKey).trim() || "v2.1",
    badge: String(obj.badge || DEFAULT_WHATS_NEW_CONFIG.badge).trim() || "What's New",
    title: String(obj.title || DEFAULT_WHATS_NEW_CONFIG.title).trim() || DEFAULT_WHATS_NEW_CONFIG.title,
    subtitle: String(obj.subtitle || DEFAULT_WHATS_NEW_CONFIG.subtitle).trim(),
    durationSeconds: Math.max(0, Math.min(120, Number(obj.durationSeconds ?? DEFAULT_WHATS_NEW_CONFIG.durationSeconds) || 0)),
    expiresAt: obj.expiresAt ? String(obj.expiresAt) : null,
    ctaLabel: String(obj.ctaLabel || DEFAULT_WHATS_NEW_CONFIG.ctaLabel).trim() || "Got It",
    highlights:
      Array.isArray(obj.highlights) && obj.highlights.length > 0
        ? obj.highlights
            .filter((h) => h && (h.title || h.detail))
            .slice(0, 6)
            .map((h) => ({
              tag: String(h.tag || "New").trim(),
              title: String(h.title || "").trim(),
              detail: String(h.detail || "").trim(),
            }))
        : DEFAULT_WHATS_NEW_CONFIG.highlights,
  };
}

export function mergeShareUnlockConfig(raw: unknown): ShareUnlockConfig {
  if (!raw || typeof raw !== "object") return DEFAULT_SHARE_UNLOCK_CONFIG;
  const obj = raw as Partial<ShareUnlockConfig>;
  return {
    enabled: obj.enabled !== false,
    title: String(obj.title || DEFAULT_SHARE_UNLOCK_CONFIG.title).trim() || DEFAULT_SHARE_UNLOCK_CONFIG.title,
    subtitle: String(obj.subtitle || DEFAULT_SHARE_UNLOCK_CONFIG.subtitle).trim(),
    xpReward: Math.max(25, Math.min(2000, Number(obj.xpReward ?? DEFAULT_SHARE_UNLOCK_CONFIG.xpReward) || 150)),
    secretFeatureName:
      String(obj.secretFeatureName || DEFAULT_SHARE_UNLOCK_CONFIG.secretFeatureName).trim() ||
      DEFAULT_SHARE_UNLOCK_CONFIG.secretFeatureName,
    secretFeatureDesc:
      String(obj.secretFeatureDesc || DEFAULT_SHARE_UNLOCK_CONFIG.secretFeatureDesc).trim() ||
      DEFAULT_SHARE_UNLOCK_CONFIG.secretFeatureDesc,
    shareMessage:
      String(obj.shareMessage || DEFAULT_SHARE_UNLOCK_CONFIG.shareMessage).trim() ||
      DEFAULT_SHARE_UNLOCK_CONFIG.shareMessage,
    shareUrl:
      String(obj.shareUrl || DEFAULT_SHARE_UNLOCK_CONFIG.shareUrl).trim() ||
      DEFAULT_SHARE_UNLOCK_CONFIG.shareUrl,
    delaySeconds: Math.max(3, Math.min(300, Number(obj.delaySeconds ?? DEFAULT_SHARE_UNLOCK_CONFIG.delaySeconds) || 20)),
    cooldownHours: Math.max(1, Math.min(720, Number(obj.cooldownHours ?? DEFAULT_SHARE_UNLOCK_CONFIG.cooldownHours) || 24)),
  };
}

export async function fetchPopupConfigs(): Promise<PopupConfigsBundle> {
  try {
    const { data, error } = await supabase
      .from("notifications")
      .select("badge,message")
      .in("badge", [WHATS_NEW_BADGE_KEY, SHARE_UNLOCK_BADGE_KEY])
      .eq("active", true);

    if (error || !data) {
      return {
        whatsNew: DEFAULT_WHATS_NEW_CONFIG,
        shareUnlock: DEFAULT_SHARE_UNLOCK_CONFIG,
      };
    }

    let whatsNew = DEFAULT_WHATS_NEW_CONFIG;
    let shareUnlock = DEFAULT_SHARE_UNLOCK_CONFIG;

    for (const row of data) {
      try {
        const parsed = JSON.parse(String(row.message || "{}"));
        if (row.badge === WHATS_NEW_BADGE_KEY) {
          whatsNew = mergeWhatsNewConfig(parsed);
        } else if (row.badge === SHARE_UNLOCK_BADGE_KEY) {
          shareUnlock = mergeShareUnlockConfig(parsed);
        }
      } catch {
        /* ignore malformed json */
      }
    }

    return { whatsNew, shareUnlock };
  } catch {
    return {
      whatsNew: DEFAULT_WHATS_NEW_CONFIG,
      shareUnlock: DEFAULT_SHARE_UNLOCK_CONFIG,
    };
  }
}
