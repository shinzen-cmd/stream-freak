"use client";

import React, { useEffect, useRef } from "react";

interface OverlayAdBlockerProps {
  embedUrl: string;
  title?: string;
  className?: string;
  onLoad?: () => void;
  onError?: () => void;
}

/**
 * OverlayAdBlocker Component
 * Renders an unsandboxed iframe (so zero embed hosts ever throw anti-sandbox errors)
 * while relying on:
 *  - Native Android MainActivity.java WebViewClient/WebChromeClient ad & popup blocking (APK)
 *  - Focus-regain protection + VideoPlayerModal allowlisted window.open guard (Web)
 */
export default function OverlayAdBlocker({
  embedUrl,
  title = "Embedded Stream Player",
  className = "",
  onLoad,
  onError,
}: OverlayAdBlockerProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  // Focus blur monitor: automatically regain focus if an embed attempts a popunder redirect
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
        allowFullScreen
        allow="autoplay; fullscreen; picture-in-picture; encrypted-media; accelerometer; gyroscope"
        referrerPolicy="origin"
        onLoad={onLoad}
        onError={onError}
      />
    </div>
  );
}
