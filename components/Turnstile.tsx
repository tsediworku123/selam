"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

type TurnstileOptions = {
  sitekey: string;
  callback: (token: string) => void;
  "expired-callback": () => void;
  "error-callback": () => void;
};

declare global {
  interface Window {
    turnstile?: {
      render: (element: HTMLElement, options: TurnstileOptions) => string;
      remove: (widgetId: string) => void;
    };
  }
}

type TurnstileProps = {
  onTokenChange: (token: string | null) => void;
  resetKey: number;
};

export default function Turnstile({
  onTokenChange,
  resetKey,
}: TurnstileProps) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const containerRef = useRef<HTMLDivElement>(null);
  const onTokenChangeRef = useRef(onTokenChange);
  const [scriptReady, setScriptReady] = useState(false);
  const [widgetError, setWidgetError] = useState<string | null>(null);

  useEffect(() => {
    onTokenChangeRef.current = onTokenChange;
  }, [onTokenChange]);

  useEffect(() => {
    if (!siteKey || !scriptReady || !containerRef.current || !window.turnstile) {
      return;
    }

    let widgetId: string;
    try {
      widgetId = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        callback: (token) => {
          setWidgetError(null);
          onTokenChangeRef.current(token);
        },
        "expired-callback": () => onTokenChangeRef.current(null),
        "error-callback": () => {
          onTokenChangeRef.current(null);
          setWidgetError("Human verification failed to load. Please try again.");
        },
      });
    } catch {
      queueMicrotask(() => {
        setWidgetError("Human verification failed to load. Please try again.");
      });
      return;
    }

    return () => {
      if (window.turnstile) window.turnstile.remove(widgetId);
    };
  }, [resetKey, scriptReady, siteKey]);

  if (!siteKey && process.env.NODE_ENV !== "production") {
    return (
      <p className="captcha-note">
        Local development mode: human verification is disabled.
      </p>
    );
  }

  if (!siteKey) {
    return (
      <p className="captcha-error" role="alert">
        Human verification is not configured. Please try again later.
      </p>
    );
  }

  return (
    <div className="captcha-shell">
      <Script
        id="cloudflare-turnstile"
        onError={() => setWidgetError("Human verification failed to load. Please refresh and try again.")}
        onReady={() => setScriptReady(true)}
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
      />
      <div ref={containerRef} />
      {widgetError && <p className="captcha-error" role="alert">{widgetError}</p>}
    </div>
  );
}
