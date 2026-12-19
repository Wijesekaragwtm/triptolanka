"use client";

import React from "react";
import { MessageCircle } from "lucide-react";
import { BRAND } from "@/config/brand";

export function WhatsAppConciergeFloat() {
  const digits = BRAND.supportPhone.replace(/[^0-9]/g, "");
  if (!digits) return null;

  const message = encodeURIComponent(
    `Hello ${BRAND.displayName} Concierge, I would like help planning a Sri Lanka journey.`
  );
  const href = `https://wa.me/${digits}?text=${message}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with TripToLanka 24/7 Concierge on WhatsApp"
      className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-pill bg-brand-primary hover:bg-brand-hover text-white text-xs font-medium shadow-lg transition-all hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-brand-focus min-h-[44px]"
    >
      <MessageCircle className="w-4 h-4" />
      <span className="hidden sm:inline">24/7 Concierge</span>
    </a>
  );
}
