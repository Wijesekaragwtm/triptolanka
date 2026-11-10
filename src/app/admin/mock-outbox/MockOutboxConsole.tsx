"use client";

import React, { useState, useEffect } from "react";
import { Mail, MessageSquare, Phone, Trash2, RefreshCw, ShieldAlert, Key } from "lucide-react";

interface OutboxItem {
  id: string;
  channel: "EMAIL" | "SMS" | "WHATSAPP";
  recipient: string;
  subject?: string;
  body_text: string;
  otp_code?: string;
  created_at: string;
}

export function MockOutboxConsole() {
  const [messages, setMessages] = useState<OutboxItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMessages = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/mock-outbox");
      if (!res.ok) {
        throw new Error("Failed to load mock outbox");
      }
      const data = await res.json();
      setMessages(data.messages || []);
    } catch (err: any) {
      setError(err.message || "Failed to load messages");
    } finally {
      setIsLoading(false);
    }
  };

  const handlePurge = async () => {
    if (!confirm("Are you sure you want to purge all simulated messages?")) return;
    try {
      await fetch("/api/admin/mock-outbox", { method: "DELETE" });
      setMessages([]);
    } catch {
      alert("Failed to purge mock outbox");
    }
  };

  useEffect(() => {
    fetchMessages();
  }, []);

  return (
    <div className="min-h-screen bg-pearl text-ink p-6 space-y-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-muted/20 pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-600 text-xs font-semibold uppercase tracking-wider mb-2">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Sandbox Simulator</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold">Simulated Communications Outbox</h1>
            <p className="text-xs text-muted">
              Inspect mock emails, SMS messages, and fixed OTP codes generated in MOCK_MODE. No outbound traffic is sent.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchMessages}
              disabled={isLoading}
              className="px-4 py-2 rounded-xl bg-surface border border-muted/20 text-xs font-semibold hover:bg-muted/10 transition-colors flex items-center gap-2"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
            <button
              onClick={handlePurge}
              disabled={messages.length === 0}
              className="px-4 py-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 text-xs font-semibold hover:bg-red-500/20 transition-colors flex items-center gap-2 disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Purge Outbox</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-600 text-xs">
            {error}
          </div>
        )}

        <div className="space-y-4">
          {messages.length === 0 && !isLoading && (
            <div className="p-12 text-center bg-surface border border-muted/20 rounded-3xl text-muted text-xs">
              No simulated messages in outbox. Perform an action like checkout or test email generation.
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className="p-5 rounded-2xl bg-surface border border-muted/20 shadow-sm space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-muted/10 pb-2">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-ocean/10 text-ocean text-xs font-semibold flex items-center gap-1.5">
                    {msg.channel === "EMAIL" && <Mail className="w-3.5 h-3.5" />}
                    {msg.channel === "SMS" && <MessageSquare className="w-3.5 h-3.5" />}
                    {msg.channel === "WHATSAPP" && <Phone className="w-3.5 h-3.5" />}
                    <span>{msg.channel}</span>
                  </span>
                  <span className="text-xs font-mono text-ink font-semibold">To: {msg.recipient}</span>
                </div>
                <span className="text-[11px] text-muted font-mono">
                  {new Date(msg.created_at).toLocaleString()}
                </span>
              </div>

              {msg.subject && (
                <div className="text-xs font-semibold text-ink">
                  Subject: <span className="text-ocean">{msg.subject}</span>
                </div>
              )}

              {msg.otp_code && (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs font-mono font-bold text-amber-700">
                  <Key className="w-3.5 h-3.5" />
                  <span>Fixed Sandbox OTP: {msg.otp_code}</span>
                </div>
              )}

              <div className="text-xs text-muted font-sans whitespace-pre-wrap bg-pearl p-3 rounded-xl border border-muted/10 max-h-48 overflow-y-auto">
                {msg.body_text}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
