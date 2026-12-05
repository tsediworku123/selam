"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, ShieldAlert, ShieldCheck } from "lucide-react";
import { useReports } from "@/context/ReportContext";
import Turnstile from "@/components/Turnstile";

type Coordinates = { latitude: number; longitude: number };

function getCurrentCoordinates(): Promise<Coordinates | null> {
  if (!navigator.geolocation) return Promise.resolve(null);

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({
          latitude: coords.latitude,
          longitude: coords.longitude,
        }),
      () => resolve(null),
      { enableHighAccuracy: false, maximumAge: 30_000, timeout: 3_000 },
    );
  });
}

export default function FlashSosPage() {
  const { addReport } = useReports();
  const [countdown, setCountdown] = useState<number | null>(null);
  const [sent, setSent] = useState(false);
  const [trackingCode, setTrackingCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);
  const [submissionError, setSubmissionError] = useState<string | null>(null);

  const submitSos = useCallback(async () => {
    setIsSubmitting(true);
    setSubmissionError(null);
    try {
      const coordinates = await getCurrentCoordinates();
      const report = await addReport({
        category: "SOS EMERGENCY",
        location: coordinates ? "GPS location shared" : "Location unavailable",
        latitude: coordinates?.latitude ?? null,
        longitude: coordinates?.longitude ?? null,
        source: "Flash SOS",
        captchaToken: captchaToken ?? undefined,
      }, idempotencyKey ?? crypto.randomUUID());
      setTrackingCode(report.trackingCode);
      setSent(true);
      setCaptchaToken(null);
      setIdempotencyKey(null);
    } catch (error) {
      setSubmissionError(
        error instanceof Error ? error.message : "Unable to send the SOS report.",
      );
      setCaptchaToken(null);
      setCaptchaResetKey((current) => current + 1);
    } finally {
      setIsSubmitting(false);
    }
  }, [addReport, captchaToken, idempotencyKey]);

  useEffect(() => {
    if (countdown === null) return;

    const timer = window.setTimeout(() => {
      if (countdown > 1) {
        setCountdown(countdown - 1);
        return;
      }

      setCountdown(null);
      void submitSos();
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [countdown, submitSos]);

  const startCountdown = () => {
    if (sent || isSubmitting || countdown !== null) return;
    if (process.env.NODE_ENV === "production" && !captchaToken) {
      setSubmissionError("Complete the human-verification check to send an alert.");
      return;
    }
    setSubmissionError(null);
    if (!idempotencyKey) setIdempotencyKey(crypto.randomUUID());
    setCountdown(5);
  };

  const cancelCountdown = () => setCountdown(null);

  return (
    <main className="page-section">
      <div className="page-shell">
        <section className="sos-card">
          <div className="page-heading">
            <span className="eyebrow-small" style={{ color: "#c83c3c" }}>
              <ShieldAlert size={14} /> Emergency support
            </span>
            <h1>Flash SOS</h1>
            <p>
              If you need urgent help, send a discreet alert to the partner
              dashboard. You can cancel during the five-second countdown.
            </p>
          </div>

          <Turnstile
            onTokenChange={setCaptchaToken}
            resetKey={captchaResetKey}
          />
          <button
            aria-label={
              isSubmitting
                ? "Sending SOS report"
                : countdown === null
                  ? "Send SOS alert"
                  : `SOS alert in ${countdown} seconds`
            }
            className="sos-button"
            disabled={
              countdown !== null ||
              sent ||
              isSubmitting ||
              (process.env.NODE_ENV === "production" && !captchaToken)
            }
            onClick={startCountdown}
            type="button"
          >
            {sent ? <Check size={33} /> : <ShieldAlert size={35} />}
            {sent ? "SOS SENT" : isSubmitting ? "SENDING" : countdown !== null ? "SENDING IN" : "HOLD FOR SOS"}
            {countdown !== null && <span className="sos-countdown">{countdown}</span>}
          </button>

          {sent ? (
            <div aria-live="polite" className="sos-success" role="status">
              SOS report sent. Keep your phone on.
              <span className="sos-case">Your tracking code is {trackingCode}. Keep it to follow up with the support team.</span>
            </div>
          ) : isSubmitting ? (
            <p aria-live="polite" className="sos-helper" role="status">
              Sending your report securely. Location sharing is optional; the alert will still send if unavailable.
            </p>
          ) : countdown !== null ? (
            <>
              <p aria-live="polite" className="sos-helper" role="status">
                Your alert will be sent in {countdown} seconds.
              </p>
              <button className="sos-cancel" onClick={cancelCountdown} type="button">
                Cancel alert
              </button>
            </>
          ) : (
            <p className="sos-helper">
              Tap the button to start a 5-second safety countdown. Your browser
              may ask to share your location; you can still send without it.
            </p>
          )}

          {submissionError && <p className="captcha-error" role="alert">{submissionError}</p>}

          <div className="safety-note" style={{ textAlign: "left" }}>
            <ShieldCheck size={17} />
            <span>For immediate danger, contact local emergency services directly. This app records the SOS in the partner dashboard; it does not dispatch emergency services.</span>
          </div>
          {sent && (
            <Link className="text-link" href="/dashboard">
              View the partner dashboard <ArrowRight size={14} />
            </Link>
          )}
        </section>
      </div>
    </main>
  );
}
