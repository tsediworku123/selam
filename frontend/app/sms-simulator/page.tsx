"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Headphones, MessageCircle, Send, ShieldCheck } from "lucide-react";
import { useReports } from "@/context/ReportContext";

type ChatMessage = {
  id: string;
  sender: "support" | "user";
  text: string;
  time: Date | null;
};

function formatTime(date: Date) {
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export default function SmsSimulatorPage() {
  const { reports } = useReports();
  const [selectedReportId, setSelectedReportId] = useState("");
  const [messagesByReport, setMessagesByReport] = useState<Record<string, ChatMessage[]>>({});
  const [draft, setDraft] = useState("");
  const timers = useRef<Set<number>>(new Set());
  const activeReportId = selectedReportId || reports[0]?.id || "";
  const selectedReport = reports.find((report) => report.id === activeReportId);
  const defaultMessages: ChatMessage[] = selectedReport
    ? [{
        id: `welcome-${selectedReport.id}`,
        sender: "support",
        text: `Hello, this is Tila Support. We’re here to listen and help at your pace. This chat is about case #${selectedReport.caseId}. What would feel helpful right now?`,
        time: null,
      }]
    : [];
  const messages = selectedReport
    ? messagesByReport[selectedReport.id] ?? defaultMessages
    : [];

  useEffect(
    () => () => {
      timers.current.forEach((timer) => window.clearTimeout(timer));
      timers.current.clear();
    },
    [],
  );

  const sendMessage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !selectedReport) return;

    setMessagesByReport((current) => ({
      ...current,
      [selectedReport.id]: [
        ...(current[selectedReport.id] ?? defaultMessages),
        { id: crypto.randomUUID(), sender: "user", text, time: new Date() },
      ],
    }));
    setDraft("");

    const timer = window.setTimeout(() => {
      timers.current.delete(timer);
      setMessagesByReport((current) => ({
        ...current,
        [selectedReport.id]: [
          ...(current[selectedReport.id] ?? defaultMessages),
          {
            id: crypto.randomUUID(),
            sender: "support",
            text: `Thank you for the update. A human agent is reviewing your case #${selectedReport.caseId} and will respond shortly.`,
            time: new Date(),
          },
        ],
      }));
    }, 2000);
    timers.current.add(timer);
  };

  return (
    <main className="page-section">
      <div className="page-shell">
        <div className="page-heading">
          <span className="eyebrow-small"><MessageCircle size={13} /> Private follow-up</span>
          <h1>Tila Support chat</h1>
          <p>
            Continue the conversation about an active report. In this demo,
            messages stay in this browser session.
          </p>
        </div>

        <section aria-label="Tila Support conversation" className="chat-card">
          <div className="chat-topbar">
            <span className="chat-avatar"><Headphones size={18} /></span>
            <div className="chat-contact">
              <strong>Tila Support</strong>
              <span><i className="online-dot" /> Support team</span>
            </div>
            <select
              aria-label="Select an active case"
              className="chat-case-select"
              disabled={reports.length === 0}
              onChange={(event) => setSelectedReportId(event.target.value)}
              value={activeReportId}
            >
              {reports.length === 0 ? (
                <option value="">No active reports</option>
              ) : (
                reports.map((report) => (
                  <option key={report.id} value={report.id}>
                    #{report.caseId} · {report.category}
                  </option>
                ))
              )}
            </select>
          </div>

          {selectedReport ? (
            <>
              <div aria-live="polite" className="chat-messages">
                <p className="chat-date">Your conversation is private</p>
                {messages.map((message) => (
                  <div
                    className={`chat-bubble ${message.sender === "user" ? "chat-bubble-user" : "chat-bubble-support"}`}
                    key={message.id}
                  >
                    {message.text}
                    {message.time && <span className="chat-time">{formatTime(message.time)}</span>}
                  </div>
                ))}
              </div>
              <form className="chat-compose" onSubmit={sendMessage}>
                <textarea
                  aria-label="Your message"
                  maxLength={1000}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Write a message..."
                  value={draft}
                />
                <button
                  aria-label="Send message"
                  className="chat-send"
                  disabled={!draft.trim()}
                  type="submit"
                >
                  <Send size={16} />
                </button>
              </form>
            </>
          ) : (
            <div className="chat-empty">
              <span className="chat-empty-icon"><MessageCircle size={24} /></span>
              <h2>No active cases yet</h2>
              <p>Create a report with the USSD simulator or Flash SOS to start a support conversation.</p>
            </div>
          )}
        </section>
        <div className="safety-note" style={{ maxWidth: 690, marginInline: "auto" }}>
          <ShieldCheck size={17} />
          <span>This is a prototype conversation. If you are in immediate danger, please contact your local emergency services.</span>
        </div>
      </div>
    </main>
  );
}
