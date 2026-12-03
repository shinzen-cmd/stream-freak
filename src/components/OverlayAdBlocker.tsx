"use client";

import React, { useEffect, useRef } from "react";
import { Capacitor } from "@capacitor/core";

interface OverlayAdBlockerProps {
  embedUrl: string;
  title?: string;
  className?: string;
  onLoad?: () => void;
  onError?: () => void;
}

/**
 * Hosts that actively refuse `<iframe sandbox>` with an anti-sandbox error screen.
 * On Android APK, native MainActivity.java blocks popups/ads even without sandbox.
 * On Web, every other host gets strict iframe sandboxing (no allow-popups / no allow-top-navigation).
 */
const ANTI_SANDBOX_HOSTS = ["vidrock.net"];

function supportsSandbox(url: string): boolean {
  const lower = url.toLowerCase();
  return !ANTI_SANDBOX_HOSTS.some((h) => lower.includes(h));
}

/**
 * OverlayAdBlocker Component
 * - On Web: applies strict `<iframe sandbox>` (blocking ALL popups & top-frame redirects)
 *   for sandbox-compatible hosts, plus focus-regain protection.
 * - On Android APK: native MainActivity WebViewClient/WebChromeClient blocks all popups & ad hosts.
 */
export default function OverlayAdBlocker({
  embedUrl,
  title = "Embedded Stream Player",
  className = "",
  onLoad,
  onError,
}: OverlayAdBlockerProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const useSandbox = !Capacitor.isNativePlatform() && supportsSandbox(embedUrl);

  // Focus blur monitor: automatically regain focus if an unsandboxed iframe attempts a popunder
  useEffect(() => {
    if (typeof window === "undefined") return;

    let refocusTimer: NodeJS.Timeout | null = null;

    const handleWindowBlur = () => {
      refocusTimer = setTimeout(() => {
        try {
          window.focus();
        } catch {
          // Ignore focus security exceptions
        }
      }, 50);
    };

    window.addEventListener("blur", handleWindowBlur);

    return () => {
      window.removeEventListener("blur", handleWindowBlur);
      if (refocusTimer) clearTimeout(refocusTimer);
    };
  }, []);

  return (
    <div className={`relative w-full h-full overflow-hidden bg-black ${className}`}>
      <iframe
        ref={iframeRef}
        src={embedUrl}
        title={title}
        className="absolute inset-0 w-full h-full border-0 z-10"
        {...(useSandbox
          ? { sandbox: "allow-scripts allow-same-origin allow-forms allow-presentation" }
          : {})}
        allowFullScreen
        allow="autoplay; fullscreen; picture-in-picture; encrypted-media; accelerometer; gyroscope"
        referrerPolicy="origin"
        onLoad={onLoad}
        onError={onError}
      />
    </div>
  );
}
