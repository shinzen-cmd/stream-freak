"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  Bell,
  Plus,
  RefreshCw,
  Pencil,
  Trash2,
  Copy,
  Eye,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Info,
  Search,
  Send,
  Pause,
  Play,
  X,
  Image as ImageIcon,
  Link2,
  Smartphone,
  Globe,
  Zap,
  Loader2,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { apiUrl } from "@/lib/apiBase";
import { APP_VERSION, extractRequiredVersion } from "@/lib/appVersion";
import {
  AppNotification,
  NotificationInput,
  NotificationTarget,
  NotificationTone,
  fetchAllNotifications,
  createNotification,
  updateNotification,
  deleteNotification,
} from "@/lib/notifications";
import NotificationPopupCard from "@/components/NotificationPopupCard";

interface NotificationFormState {
  title: string;
  message: string;
  tone: NotificationTone;
  badge: string;
  image_url: string;
  cta_label: string;
  cta_url: string;
  dismissible: boolean;
  show_once: boolean;
  active: boolean;
  expires_at: string;
  target_platform: NotificationTarget;
}

const EMPTY_FORM: NotificationFormState = {
  title: "",
  message: "",
  tone: "info",
  badge: "",
  image_url: "",
  cta_label: "",
  cta_url: "",
  dismissible: true,
  show_once: true,
  active: true,
  expires_at: "",
  target_platform: "all",
};

const TONE_OPTIONS: Array<{
  id: NotificationTone;
  label: string;
  desc: string;
  dot: string;
  activeCls: string;
  Icon: React.ElementType;
}> = [
  {
    id: "info",
    label: "Info",
    desc: "General news",
    dot: "bg-sky-400",
    activeCls: "bg-sky-500/15 border-sky-500/45 text-sky-300",
    Icon: Info,
  },
  {
    id: "success",
    label: "Release",
    desc: "New drops",
    dot: "bg-emerald-400",
    activeCls: "bg-emerald-500/15 border-emerald-500/45 text-emerald-300",
    Icon: CheckCircle2,
  },
  {
    id: "warning",
    label: "Notice",
    desc: "Maintenance",
    dot: "bg-amber-400",
    activeCls: "bg-amber-500/15 border-amber-500/45 text-amber-300",
    Icon: AlertTriangle,
  },
  {
    id: "urgent",
    label: "Urgent",
    desc: "Critical alert",
    dot: "bg-rose-400",
    activeCls: "bg-rose-500/15 border-rose-500/45 text-rose-300",
    Icon: Bell,
  },
];

function toLocalInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function hoursFromNowInput(hours: number): string {
  const d = new Date(Date.now() + hours * 3600 * 1000);
  return toLocalInputValue(d.toISOString());
}

const PRESETS: Array<{ label: string; build: () => NotificationFormState }> = [
  {
    label: "New Drop",
    build: () => ({
      ...EMPTY_FORM,
      title: "New Episodes & Movies Added",
      message: "Fresh releases are now live in 1080p. Tap below to explore what just dropped.",
      tone: "success",
      badge: "NEW DROP",
      cta_label: "Explore Now",
      cta_url: "/explore",
      expires_at: hoursFromNowInput(72),
    }),
  },
  {
    label: "App Update",
    build: () => ({
      ...EMPTY_FORM,
      title: "New Stream Freak Update Available",
      message: "We improved playback speed, added new features, and squashed bugs. Install the latest version for the best experience.",
      tone: "info",
      badge: "UPDATE",
      cta_label: "Download Update",
      cta_url: "",
      show_once: true,
      dismissible: true,
    }),
  },
  {
    label: "Force App Update",
    build: () => ({
      ...EMPTY_FORM,
      title: "Required App Update",
      message: "Your current version of Stream Freak is outdated. Download and install the latest update using the link below to continue using the app.",
      tone: "urgent",
      badge: "UPDATE v1.1.0",
      cta_label: "Download Update",
      cta_url: "",
      show_once: false,
      dismissible: false,
      active: true,
    }),
  },
  {
    label: "Maintenance",
    build: () => ({
      ...EMPTY_FORM,
      title: "Scheduled Server Maintenance",
      message: "Some stream mirrors may briefly buffer while we upgrade servers. Switch to Server 2 if needed.",
      tone: "warning",
      badge: "MAINTENANCE",
      show_once: false,
      expires_at: hoursFromNowInput(24),
    }),
  },
  {
    label: "Desi Drama Drop",
    build: () => ({
      ...EMPTY_FORM,
      title: "New Pakistani & Indian Dramas Live 💫",
      message: "Fresh drama episodes and fan-favourite serials are streaming now in HD. Jump into the Dramas hub!",
      tone: "success",
      badge: "DRAMAS",
      cta_label: "Browse Dramas",
      cta_url: "/dramas",
      expires_at: hoursFromNowInput(72),
    }),
  },
  {
    label: "Watch Party Night",
    build: () => ({
      ...EMPTY_FORM,
      title: "Movie Night With Friends 🍿",
      message: "Launch a private screening room in 1 tap, share your code, and stream together with live chat & reactions.",
      tone: "info",
      badge: "WATCH PARTY",
      cta_label: "Open Watch Party",
      cta_url: "/party",
      expires_at: hoursFromNowInput(48),
    }),
  },
  {
    label: "Urgent Alert",
    build: () => ({
      ...EMPTY_FORM,
      title: "Important Announcement",
      message: "Please read this important update from the Stream Freak team.",
      tone: "urgent",
      badge: "IMPORTANT",
      show_once: false,
      dismissible: true,
    }),
  },
];

type FilterTab = "all" | "active" | "paused" | "expired";

function ToggleSwitch({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (val: boolean) => void;
  label: string;
  hint: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition cursor-pointer ${
        checked
          ? "bg-emerald-500/10 border-emerald-500/30"
          : "bg-white/[0.02] border-white/[0.07] hover:bg-white/[0.04]"
      }`}
    >
      <div className="min-w-0">
        <p className="text-xs font-semibold text-white">{label}</p>
        <p className="text-[11px] text-white/45 truncate">{hint}</p>
      </div>
      <div
        className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
          checked ? "bg-emerald-500" : "bg-white/15"
        }`}
      >
        <div
          className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-4" : "translate-x-0"
          }`}
        />
      </div>
    </button>
  );
}

export default function AdminNotificationStudio() {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<NotificationFormState>(EMPTY_FORM);
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [showFullscreenTest, setShowFullscreenTest] = useState(false);
  const [filterTab, setFilterTab] = useState<FilterTab>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [sendAndroidPush, setSendAndroidPush] = useState(false);
  const [pushStatus, setPushStatus] = useState<{
    loaded: boolean;
    configured: boolean;
    deviceCount: number;
    androidCount: number;
    webCount: number;
  }>({ loaded: false, configured: false, deviceCount: 0, androidCount: 0, webCount: 0 });

  // Auto-Notify Daily Engine state
  const [autoSettings, setAutoSettings] = useState<{
    enabled: boolean;
    max_per_day: number;
    target_platform: NotificationTarget;
    sentToday: number;
    tableReady: boolean;
    loaded: boolean;
  }>({
    enabled: false,
    max_per_day: 4,
    target_platform: "all",
    sentToday: 0,
    tableReady: true,
    loaded: false,
  });
  const [autoSaving, setAutoSaving] = useState(false);
  const [autoTriggering, setAutoTriggering] = useState(false);
  const [autoMsg, setAutoMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Dormant User Win-Back state
  const [winbackDays, setWinbackDays] = useState(3);
  const [dormantCount, setDormantCount] = useState<number | null>(null);
  const [winbackSending, setWinbackSending] = useState(false);
  const [winbackMsg, setWinbackMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadWinbackCount = useCallback(async (days: number) => {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) return;
      const res = await fetch(apiUrl(`/api/cron/winback?days=${days}`), {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) return;
      const json = (await res.json()) as { dormantCount?: number };
      setDormantCount(json.dormantCount ?? 0);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    void loadWinbackCount(winbackDays);
  }, [winbackDays, loadWinbackCount]);

  const triggerWinbackNow = async () => {
    setWinbackSending(true);
    setWinbackMsg(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      const res = await fetch(apiUrl("/api/cron/winback"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({ days: winbackDays }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        sent?: number;
        total?: number;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setWinbackMsg({ type: "err", text: json.error || "Win-back failed." });
      } else if ((json.total ?? 0) === 0) {
        setWinbackMsg({ type: "ok", text: json.message || "No inactive devices due right now." });
      } else {
        setWinbackMsg({
          type: "ok",
          text: `Sent win-back alert to ${json.sent ?? 0}/${json.total ?? 0} inactive phones.`,
        });
        void loadWinbackCount(winbackDays);
      }
    } catch {
      setWinbackMsg({ type: "err", text: "Network error sending win-back." });
    } finally {
      setWinbackSending(false);
    }
  };

  const loadPushStatus = useCallback(async () => {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) return;
      const [pushRes, autoRes] = await Promise.all([
        fetch(apiUrl("/api/admin/push"), {
          headers: { Authorization: `Bearer ${accessToken}` },
        }),
        fetch(apiUrl("/api/cron/auto-notify"), {
          headers: { Authorization: `Bearer ${accessToken}` },
        }),
      ]);
      if (pushRes.ok) {
        const json = (await pushRes.json()) as {
          configured?: boolean;
          deviceCount?: number;
          androidCount?: number;
          webCount?: number;
        };
        setPushStatus({
          loaded: true,
          configured: Boolean(json.configured),
          deviceCount: json.deviceCount ?? 0,
          androidCount: json.androidCount ?? 0,
          webCount: json.webCount ?? 0,
        });
      }
      if (autoRes.ok) {
        const aJson = (await autoRes.json()) as {
          settings?: { enabled: boolean; max_per_day: number; target_platform: NotificationTarget };
          sentToday?: number;
          tableReady?: boolean;
        };
        setAutoSettings({
          enabled: Boolean(aJson.settings?.enabled),
          max_per_day: aJson.settings?.max_per_day ?? 4,
          target_platform: aJson.settings?.target_platform ?? "all",
          sentToday: aJson.sentToday ?? 0,
          tableReady: aJson.tableReady !== false,
          loaded: true,
        });
      }
    } catch {
      /* ignore */
    }
  }, []);

  const saveAutoSettings = async (patch: {
    enabled?: boolean;
    max_per_day?: number;
    target_platform?: NotificationTarget;
  }) => {
    const next = {
      enabled: patch.enabled ?? autoSettings.enabled,
      max_per_day: patch.max_per_day ?? autoSettings.max_per_day,
      target_platform: patch.target_platform ?? autoSettings.target_platform,
    };
    setAutoSettings((prev) => ({ ...prev, ...next }));
    setAutoSaving(true);
    setAutoMsg(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      const res = await fetch(apiUrl("/api/cron/auto-notify"), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify(next),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setAutoMsg({ type: "err", text: json.error || "Could not save auto-drop settings." });
      } else {
        setAutoMsg({ type: "ok", text: "Auto-drop settings saved." });
      }
    } catch {
      setAutoMsg({ type: "err", text: "Network error saving settings." });
    } finally {
      setAutoSaving(false);
    }
  };

  const triggerAutoDropNow = async () => {
    setAutoTriggering(true);
    setAutoMsg(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      const res = await fetch(apiUrl("/api/cron/auto-notify"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({ force: true }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        drop?: { title?: string };
        sent?: number;
        total?: number;
        sentToday?: number;
        error?: string;
      };
      if (!res.ok) {
        setAutoMsg({ type: "err", text: json.error || "Could not send auto-drop." });
      } else {
        setAutoMsg({
          type: "ok",
          text: `Sent "${json.drop?.title || "Trending Drop"}" to ${json.sent ?? 0}/${json.total ?? 0} devices.`,
        });
        if (typeof json.sentToday === "number") {
          setAutoSettings((prev) => ({ ...prev, sentToday: json.sentToday! }));
        }
      }
    } catch {
      setAutoMsg({ type: "err", text: "Network error triggering auto-drop." });
    } finally {
      setAutoTriggering(false);
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await fetchAllNotifications();
    if (error) {
      setStatusMsg({ type: "err", text: error });
    }
    setItems(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    loadPushStatus();
  }, [load, loadPushStatus]);

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setStatusMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    if (!form.title.trim() || !form.message.trim()) {
      setStatusMsg({ type: "err", text: "Title and message are required." });
      return;
    }
    if (!form.dismissible && !form.cta_url.trim()) {
      setShowAdvanced(true);
      setStatusMsg({
        type: "err",
        text: "Please paste an App Update / Download Link before publishing a non-dismissible lock.",
      });
      return;
    }

    setSaving(true);
    const payload: NotificationInput = {
      title: form.title.trim(),
      message: form.message.trim(),
      tone: form.tone,
      badge: form.badge.trim() || null,
      image_url: form.image_url.trim() || null,
      cta_label: form.cta_label.trim() || null,
      cta_url: form.cta_url.trim() || null,
      dismissible: form.dismissible,
      show_once: form.show_once,
      active: form.active,
      expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
      target_platform: form.target_platform,
    };

    const res = editingId
      ? await updateNotification(editingId, payload)
      : await createNotification(payload);

    if (res.error) {
      setSaving(false);
      setStatusMsg({ type: "err", text: res.error });
      return;
    }

    let pushSummary = "";
    if (sendAndroidPush) {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const accessToken = sessionData.session?.access_token;
        const pushRes = await fetch(apiUrl("/api/admin/push"), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
          body: JSON.stringify({
            title: payload.title,
            message: payload.message,
            imageUrl: payload.image_url,
            url: payload.cta_url,
            target: form.target_platform,
          }),
        });
        const pushJson = (await pushRes.json().catch(() => ({}))) as {
          sent?: number;
          total?: number;
          error?: string;
        };
        if (!pushRes.ok) {
          pushSummary = ` (Push skipped: ${pushJson.error || "not configured"})`;
        } else if ((pushJson.total ?? 0) === 0) {
          pushSummary = ` (No ${form.target_platform === "all" ? "" : form.target_platform + " "}devices subscribed yet)`;
        } else {
          pushSummary = ` • Push sent to ${pushJson.sent ?? 0}/${pushJson.total ?? 0} devices`;
        }
      } catch {
        pushSummary = " (Push request failed)";
      }
      void loadPushStatus();
    }

    setSaving(false);
    setStatusMsg({
      type: "ok",
      text: `${editingId ? "Broadcast updated" : "Broadcast published to all users"}${pushSummary}.`,
    });
    setEditingId(null);
    setForm(EMPTY_FORM);
    setSendAndroidPush(false);
    load();
  };

  const loadIntoForm = (n: AppNotification, asEdit: boolean) => {
    setEditingId(asEdit ? n.id : null);
    setForm({
      title: n.title,
      message: n.message,
      tone: n.tone,
      badge: n.badge ?? "",
      image_url: n.image_url ?? "",
      cta_label: n.cta_label ?? "",
      cta_url: n.cta_url ?? "",
      dismissible: n.dismissible,
      show_once: n.show_once,
      active: asEdit ? n.active : true,
      expires_at: toLocalInputValue(n.expires_at),
      target_platform: n.target_platform ?? "all",
    });
    if (n.image_url || n.cta_label || n.cta_url) {
      setShowAdvanced(true);
    }
    setStatusMsg(
      asEdit
        ? null
        : { type: "ok", text: "Duplicated into composer. Adjust details and publish." }
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleToggleActive = async (n: AppNotification) => {
    const { error } = await updateNotification(n.id, { active: !n.active });
    if (error) {
      setStatusMsg({ type: "err", text: error });
      return;
    }
    load();
  };

  const handleDelete = async (id: string) => {
    const { error } = await deleteNotification(id);
    if (error) {
      setStatusMsg({ type: "err", text: error });
      return;
    }
    if (editingId === id) resetForm();
    load();
  };

  const isExpired = (n: AppNotification) =>
    Boolean(n.expires_at && new Date(n.expires_at).getTime() <= Date.now());

  const counts = useMemo(() => {
    let active = 0;
    let paused = 0;
    let expired = 0;
    for (const n of items) {
      if (isExpired(n)) expired++;
      else if (n.active) active++;
      else paused++;
    }
    return { all: items.length, active, paused, expired };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((n) => {
      const exp = isExpired(n);
      if (filterTab === "active" && (!n.active || exp)) return false;
      if (filterTab === "paused" && (n.active || exp)) return false;
      if (filterTab === "expired" && !exp) return false;
      if (q && !n.title.toLowerCase().includes(q) && !n.message.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [items, filterTab, searchQuery]);

  const inputCls =
    "w-full bg-white/[0.04] border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-white/25 outline-none focus:border-emerald-500/60 transition";

  return (
    <div className="flex flex-col gap-6">
      {/* Top Studio Header + Quick Presets */}
      <div className="bg-[#0e1017] border border-white/[0.07] rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">Broadcast Studio</h2>
            <p className="text-xs text-white/45">
              Create and manage global popup notifications across Phone, TV, and PC.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 font-semibold">
              {counts.active} Live
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white/[0.05] text-white/55 border border-white/[0.08] font-medium">
              {counts.all} Total
            </span>
          </div>
        </div>

        {/* 1-Tap Preset Templates */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.06]">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-white/40 mr-1">
            Templates:
          </span>
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setEditingId(null);
                const next = p.build();
                setForm(next);
                if (next.cta_label || next.cta_url) setShowAdvanced(true);
                setStatusMsg(null);
              }}
              className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-emerald-500/15 hover:text-emerald-300 hover:border-emerald-500/30 border border-white/[0.08] text-xs font-semibold text-white/75 transition cursor-pointer"
            >
              {p.label}
            </button>
          ))}
          {(form.title || form.message || editingId) && (
            <button
              type="button"
              onClick={resetForm}
              className="px-2.5 py-1.5 rounded-xl text-xs text-white/45 hover:text-white transition cursor-pointer ml-auto"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Composer + Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-7 bg-[#0e1017] border border-white/[0.07] rounded-2xl p-5 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-white">
              {editingId ? "Editing Broadcast" : "Compose Popup"}
            </p>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-rose-400 hover:text-rose-300 font-semibold cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>

          {/* Visual Tone Selector */}
          <div>
            <label className="text-xs text-white/50 block mb-2">Style</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {TONE_OPTIONS.map((t) => {
                const active = form.tone === t.id;
                const Icon = t.Icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setForm({ ...form, tone: t.id })}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition cursor-pointer ${
                      active
                        ? t.activeCls
                        : "bg-white/[0.03] border-white/[0.07] text-white/60 hover:bg-white/[0.06] hover:text-white"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold leading-tight">{t.label}</p>
                      <p className="text-[10px] opacity-65 truncate">{t.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Title & Tag */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="text-xs text-white/50 block mb-1">Headline *</label>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. New Bollywood & Anime Drops"
                required
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-xs text-white/50 block mb-1">Tag (Optional)</label>
              <input
                value={form.badge}
                onChange={(e) => setForm({ ...form, badge: e.target.value })}
                placeholder="UPDATE"
                maxLength={24}
                className={inputCls}
              />
            </div>
          </div>

          {/* Message */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs text-white/50">Message *</label>
              <span className="text-[10px] text-white/30">{form.message.length} chars</span>
            </div>
            <textarea
              rows={3}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="Write the message users will see when they open Stream Freak..."
              required
              className={`${inputCls} resize-y`}
            />
          </div>

          {/* Media & Action Button (Collapsible or Open) */}
          <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-white/75 hover:text-white transition cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
                <span>Banner Image & Action Button (Optional)</span>
              </span>
              <span className="text-[11px] text-white/40">{showAdvanced ? "Hide" : "Show"}</span>
            </button>

            {showAdvanced && (
              <div className="p-3.5 pt-1 flex flex-col gap-3 border-t border-white/[0.05]">
                <div>
                  <label className="text-xs text-white/45 block mb-1">Banner Image URL</label>
                  <input
                    value={form.image_url}
                    onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                    placeholder="https://image.tmdb.org/t/p/w780/..."
                    className={inputCls}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-white/45 block mb-1">Button Text</label>
                    <input
                      value={form.cta_label}
                      onChange={(e) => setForm({ ...form, cta_label: e.target.value })}
                      placeholder="Watch Now"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-white/45 block mb-1 flex items-center gap-1">
                      <Link2 className="w-3 h-3" />{" "}
                      {!form.dismissible ? "App Update / Download Link (Required)" : "Button / Update Link"}
                    </label>
                    <input
                      value={form.cta_url}
                      onChange={(e) => setForm({ ...form, cta_url: e.target.value })}
                      placeholder={!form.dismissible ? "https://your-apk-download-link..." : "/anime or https://..."}
                      className={inputCls}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Quick Expiry Selector */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs text-white/50 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-white/40" /> Auto-Expire
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: "Never", val: "" },
                  { label: "24h", val: hoursFromNowInput(24) },
                  { label: "3d", val: hoursFromNowInput(72) },
                  { label: "7d", val: hoursFromNowInput(168) },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setForm({ ...form, expires_at: opt.val })}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                      (opt.val === "" && !form.expires_at)
                        ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/35"
                        : "bg-white/[0.04] text-white/60 border-white/[0.08] hover:text-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            {form.expires_at && (
              <input
                type="datetime-local"
                value={form.expires_at}
                onChange={(e) => setForm({ ...form, expires_at: e.target.value })}
                className={inputCls}
              />
            )}
          </div>

          {/* Target Platform Selector (Web vs Android App vs Both) */}
          <div className="flex flex-col gap-2">
            <label className="text-xs text-white/50">Target Platform (Popup &amp; Push)</label>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: "all", label: "All Devices", Icon: Globe },
                { id: "android", label: "Android App", Icon: Smartphone },
                { id: "web", label: "Web Only", Icon: Globe },
              ] as const).map(({ id, label, Icon }) => {
                const active = form.target_platform === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setForm({ ...form, target_platform: id })}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                      active
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                        : "bg-white/[0.02] border-white/[0.08] text-white/55 hover:text-white"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Behavior Toggle Switches */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <ToggleSwitch
              checked={form.active}
              onChange={(v) => setForm({ ...form, active: v })}
              label="Publish Live"
              hint={form.active ? "Visible in-app now" : "Saved paused"}
            />
            <ToggleSwitch
              checked={sendAndroidPush}
              onChange={setSendAndroidPush}
              label="Send Push Alert"
              hint={
                pushStatus.loaded
                  ? pushStatus.configured
                    ? `${pushStatus.androidCount} Android · ${pushStatus.webCount} Web`
                    : "Connect Firebase env in Vercel"
                  : "Send via Firebase FCM"
              }
            />
            <ToggleSwitch
              checked={!form.dismissible}
              onChange={(v) => {
                setForm({
                  ...form,
                  dismissible: !v,
                  show_once: v ? false : form.show_once,
                });
                if (v) setShowAdvanced(true);
              }}
              label="Force Update Lock"
              hint={!form.dismissible ? "Blocks app until updated" : "Users can dismiss"}
            />
            <ToggleSwitch
              checked={form.show_once}
              onChange={(v) => setForm({ ...form, show_once: v })}
              label="Show Once"
              hint={form.show_once ? "Once per device" : "Every app launch"}
            />
          </div>

          {!form.dismissible && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 p-3.5 flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-rose-200">
                  Minimum Required APK Version
                </label>
                <span className="text-[11px] font-mono text-white/60">
                  This build: v{APP_VERSION}
                </span>
              </div>
              <input
                value={extractRequiredVersion(form.badge) ?? ""}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/[^0-9.]/g, "");
                  setForm({
                    ...form,
                    badge: cleaned ? `UPDATE v${cleaned}` : "UPDATE REQUIRED",
                  });
                }}
                placeholder="e.g. 1.1.0"
                className={inputCls}
              />
              <p className="text-[11px] text-rose-200/75 leading-relaxed">
                Users on older APKs below this version stay locked until they install the update. Once they install the new version (or visit on web), the popup disappears automatically.
              </p>
            </div>
          )}

          {sendAndroidPush && (
            <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-200">
              <Smartphone className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                {pushStatus.configured
                  ? `Will also send a native Android push alert to ${pushStatus.deviceCount} registered phone${pushStatus.deviceCount === 1 ? "" : "s"}.`
                  : "Firebase push will trigger once FIREBASE_SERVICE_ACCOUNT_JSON & SUPABASE_SERVICE_ROLE_KEY are set in Vercel."}
              </span>
            </div>
          )}

          {statusMsg && (
            <div
              className={`px-3.5 py-2.5 rounded-xl text-xs font-medium border ${
                statusMsg.type === "ok"
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                  : "bg-rose-500/10 border-rose-500/30 text-rose-300"
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-bold transition cursor-pointer shadow-lg shadow-emerald-600/20"
            >
              <Send className="w-4 h-4" />
              {saving ? "Saving..." : editingId ? "Save Changes" : "Publish Broadcast"}
            </button>
            <button
              type="button"
              onClick={() => setShowFullscreenTest(true)}
              className="flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-white/85 text-sm font-semibold transition cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              <span>Test Popup</span>
            </button>
          </div>
        </form>

        {/* Live Preview Panel */}
        <div className="xl:col-span-5 flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-white/45">
              Live User Preview
            </span>
            <span className="text-[11px] text-white/35">Phone · TV · PC</span>
          </div>
          <div className="relative p-5 sm:p-6 rounded-2xl bg-[#07080d] border border-white/[0.08] flex items-center justify-center min-h-[280px]">
            <NotificationPopupCard
              title={form.title}
              message={form.message}
              tone={form.tone}
              badge={form.badge}
              imageUrl={form.image_url}
              ctaLabel={form.cta_label}
              ctaUrl={form.cta_url}
              dismissible={form.dismissible}
              isPreview
            />
          </div>
        </div>
      </div>

      {/* Broadcast History & Management */}
      <div className="bg-[#0e1017] border border-white/[0.07] rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Status Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: "all", label: "All", count: counts.all },
                { id: "active", label: "Live", count: counts.active },
                { id: "paused", label: "Paused", count: counts.paused },
                { id: "expired", label: "Expired", count: counts.expired },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilterTab(t.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  filterTab === t.id
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/35"
                    : "bg-white/[0.04] text-white/55 border border-white/[0.06] hover:text-white"
                }`}
              >
                {t.label} ({t.count})
              </button>
            ))}
          </div>

          {/* Search + Refresh */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-48">
              <Search className="w-3.5 h-3.5 text-white/35 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search broadcasts..."
                className="w-full bg-white/[0.04] border border-white/[0.08] rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-white/30 outline-none focus:border-emerald-500/50"
              />
            </div>
            <button
              type="button"
              onClick={load}
              className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-emerald-400 cursor-pointer shrink-0"
              title="Refresh list"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="p-8 text-center text-xs text-white/40">
            {loading ? "Loading broadcasts..." : "No notifications match this filter."}
          </div>
        ) : (
          <div className="divide-y divide-white/[0.05]">
            {filteredItems.map((n) => {
              const expired = isExpired(n);
              return (
                <div
                  key={n.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.02] transition"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          expired
                            ? "bg-amber-500/15 text-amber-300"
                            : n.active
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-white/5 text-white/45"
                        }`}
                      >
                        {expired ? "Expired" : n.active ? "Live" : "Paused"}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-white/[0.05] text-white/60">
                        {n.tone}
                      </span>
                      {n.badge && (
                        <span className="text-[10px] font-bold uppercase text-white/50">
                          {n.badge}
                        </span>
                      )}
                      <span className="text-[11px] text-white/35">
                        · {n.show_once ? "Show once" : "Every launch"}
                        {n.dismissible ? "" : " · Mandatory"}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-white truncate">{n.title}</p>
                    <p className="text-xs text-white/50 line-clamp-2 mt-0.5">{n.message}</p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!expired && (
                      <button
                        type="button"
                        onClick={() => handleToggleActive(n)}
                        title={n.active ? "Pause broadcast" : "Activate broadcast"}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-white/80 cursor-pointer"
                      >
                        {n.active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        <span>{n.active ? "Pause" : "Go Live"}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => loadIntoForm(n, false)}
                      title="Duplicate into composer"
                      className="p-2 rounded-lg text-white/50 hover:text-emerald-300 hover:bg-emerald-500/10 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => loadIntoForm(n, true)}
                      title="Edit broadcast"
                      className="p-2 rounded-lg text-white/50 hover:text-white hover:bg-white/10 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(n.id)}
                      title="Delete broadcast"
                      className="p-2 rounded-lg text-white/50 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Auto-Drops Daily Notification Engine */}
      <div className="bg-[#0e1017] border border-white/[0.07] rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <Zap className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Auto-Drops Engine (Daily Trending Push)</h3>
              <p className="text-xs text-white/45">
                Automatically sends trending Movies, TV Shows, Bollywood &amp; Anime with posters and deep links.
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white/[0.05] border border-white/[0.08] text-white/75">
            Sent today: {autoSettings.sentToday} / {autoSettings.max_per_day}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
          <ToggleSwitch
            checked={autoSettings.enabled}
            onChange={(v) => void saveAutoSettings({ enabled: v })}
            label="Auto-Drops Active"
            hint={autoSettings.enabled ? "Scheduled pushes ON" : "Paused"}
          />

          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-white/45">
              Drops Per Day
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {[2, 4, 6, 8].map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={autoSaving}
                  onClick={() => void saveAutoSettings({ max_per_day: n })}
                  className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    autoSettings.max_per_day === n
                      ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
                      : "bg-white/[0.03] border-white/[0.08] text-white/55 hover:text-white"
                  }`}
                >
                  {n}/day
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-white/45">
              Auto-Drop Target
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {([
                { id: "all", label: "All" },
                { id: "android", label: "App" },
                { id: "web", label: "Web" },
              ] as const).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  disabled={autoSaving}
                  onClick={() => void saveAutoSettings({ target_platform: t.id })}
                  className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    autoSettings.target_platform === t.id
                      ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
                      : "bg-white/[0.03] border-white/[0.08] text-white/55 hover:text-white"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.06]">
          <p className="text-[11px] text-white/45">
            Rotates Movie → TV → Anime → Bollywood and never repeats a title within 14 days.
          </p>
          <button
            type="button"
            onClick={() => void triggerAutoDropNow()}
            disabled={autoTriggering}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition disabled:opacity-50 cursor-pointer"
          >
            {autoTriggering ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
            Send 1 Auto-Drop Now
          </button>
        </div>

        {autoMsg && (
          <div
            className={`px-3.5 py-2.5 rounded-xl text-xs font-medium border ${
              autoMsg.type === "ok"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                : "bg-rose-500/10 border-rose-500/30 text-rose-300"
            }`}
          >
            {autoMsg.text}
          </div>
        )}
      </div>

      {/* Dormant App User Win-Back Automation */}
      <div className="bg-[#0e1017] border border-white/[0.07] rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Inactive App Win-Back Automation</h3>
              <p className="text-xs text-white/45">
                Automatically nudges phones that installed Stream Freak but haven&apos;t opened it recently (max 1x/week per device).
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/10 border border-amber-500/25 text-amber-300">
            {dormantCount === null ? "Checking..." : `${dormantCount} inactive (${winbackDays}d+)`}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-white/45 mr-1">
              Inactive for:
            </span>
            {[2, 3, 5, 7].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setWinbackDays(d)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  winbackDays === d
                    ? "bg-amber-500/20 border-amber-500/40 text-amber-300"
                    : "bg-white/[0.03] border-white/[0.08] text-white/55 hover:text-white"
                }`}
              >
                {d}d+
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void triggerWinbackNow()}
            disabled={winbackSending}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold transition disabled:opacity-50 cursor-pointer"
          >
            {winbackSending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            Nudge Inactive Phones Now
          </button>
        </div>

        {winbackMsg && (
          <div
            className={`px-3.5 py-2.5 rounded-xl text-xs font-medium border ${
              winbackMsg.type === "ok"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                : "bg-rose-500/10 border-rose-500/30 text-rose-300"
            }`}
          >
            {winbackMsg.text}
          </div>
        )}
      </div>

      {/* Fullscreen Interactive Test Modal */}
      {showFullscreenTest && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in"
          onClick={() => setShowFullscreenTest(false)}
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md flex flex-col gap-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                Fullscreen Test Preview
              </span>
              <button
                type="button"
                onClick={() => setShowFullscreenTest(false)}
                className="p-1 rounded-lg bg-white/10 text-white/70 hover:text-white cursor-pointer"
                aria-label="Close test preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <NotificationPopupCard
              title={form.title}
              message={form.message}
              tone={form.tone}
              badge={form.badge}
              imageUrl={form.image_url}
              ctaLabel={form.cta_label}
              ctaUrl={form.cta_url}
              dismissible={form.dismissible}
              onDismiss={() => setShowFullscreenTest(false)}
              onAction={() => setShowFullscreenTest(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
