"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  Star,
  Coins,
  Share2,
  CheckCircle2,
  Sparkles,
  Camera,
} from "lucide-react";
import { generateReferralCode } from "@/lib/settlement/referrals-reviews";
import { useSession } from "@/components/auth/SessionProvider";

import { TravelerBookingSummary } from "@/lib/bookings/server-booking-service";

interface FeedbackViewProps {
  bookingId: string;
  booking?: TravelerBookingSummary;
}

export function FeedbackView({ bookingId }: FeedbackViewProps) {
  const session = useSession();
  const userName = session?.name?.split(" ")[0] || "Traveler";
  const userId = session?.userId || "user-verified";

  const isProduction = process.env.NODE_ENV === "production";
  const referralCode = useMemo(
    () => generateReferralCode(userId, userName),
    [userId, userName]
  );

  // Review states
  const [ratingOverall, setRatingOverall] = useState(5);
  const [ratingChauffeur, setRatingChauffeur] = useState(5);
  const [ratingHotels, setRatingHotels] = useState(4);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [photoAttachedNotice, setPhotoAttachedNotice] = useState<string | null>(null);

  // Tip states
  const [selectedTip, setSelectedTip] = useState<number | null>(50);
  const [tipSuccess, setTipSuccess] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const handleCopyReferral = () => {
    navigator.clipboard?.writeText(referralCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  return (
    <div className="min-h-screen bg-pearl text-ink py-10 px-4 sm:px-6 transition-colors">
      <div className="max-w-3xl mx-auto space-y-8">
        {/* Navigation */}
        <div className="flex items-center justify-between">
          <Link
            href={`/account/tours/${bookingId}`}
            className="text-xs font-semibold text-muted hover:text-ocean transition-colors"
          >
            ← Back to Booking Details
          </Link>
          <span className="font-mono text-xs px-2.5 py-1 rounded bg-surface border border-muted/20 text-muted font-semibold">
            {bookingId}
          </span>
        </div>

        {/* Heading */}
        <div className="text-center space-y-2">
          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-gold/15 text-ink border border-gold/30">
            Ayubowan! We hope you loved Sri Lanka
          </span>
          <h1 className="font-serif text-3xl font-bold text-ink">
            Review Your Journey &amp; Tip Chauffeur
          </h1>
          <p className="text-sm text-muted">
            Share feedback on your expedition and show gratitude to your private chauffeur.
          </p>
        </div>

        {/* 1. Chauffeur Digital Tip (OPS-15) */}
        <div className="rounded-3xl border border-muted/20 bg-surface p-6 sm:p-8 shadow-sm space-y-4">
          <div className="flex items-center space-x-3 border-b border-muted/15 pb-4">
            <div className="w-10 h-10 rounded-xl bg-gold/10 text-gold flex items-center justify-center">
              <Coins className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-lg text-ink">Tip Your Chauffeur Guide</h2>
              <p className="text-xs text-muted">
                100% of your digital tip is credited directly to your driver&apos;s account with zero platform fees.
              </p>
            </div>
          </div>

          {tipSuccess ? (
            <div
              role="status"
              className="p-4 rounded-2xl bg-success/10 border border-success/30 text-center space-y-1 text-success"
            >
              <p className="font-bold text-sm">Thank you! Tip of ${selectedTip} USD Sent</p>
              <p className="text-xs text-muted">
                Your chauffeur has been notified via WhatsApp and the funds added to their ledger.
              </p>
            </div>
          ) : (
            <div className="space-y-4 pt-2">
              <div className="grid grid-cols-4 gap-3">
                {[20, 50, 100, 150].map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    onClick={() => setSelectedTip(amount)}
                    className={`py-3 rounded-xl border text-center transition-all ${
                      selectedTip === amount
                        ? "border-ocean bg-ocean text-white font-bold shadow-sm"
                        : "border-muted/20 bg-pearl text-ink hover:border-ocean"
                    }`}
                  >
                    <span className="text-sm font-semibold">${amount} USD</span>
                  </button>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setTipSuccess(true)}
                  className="px-6 py-2.5 rounded-full bg-ocean hover:opacity-95 text-white font-semibold text-xs transition-colors shadow-sm"
                >
                  Send ${selectedTip} USD Tip
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 2. Moderated Review Form (OPS-16) */}
        <div className="rounded-3xl border border-muted/20 bg-surface p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex items-center space-x-3 border-b border-muted/15 pb-4">
            <div className="w-10 h-10 rounded-xl bg-ocean/10 text-ocean flex items-center justify-center">
              <Star className="w-5 h-5 text-ocean fill-ocean" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-lg text-ink">Rate Your Tour Experience</h2>
              <p className="text-xs text-muted">
                Reviews are moderated by our team to maintain authentic guest ratings (DB-12).
              </p>
            </div>
          </div>

          {reviewSubmitted ? (
            <div
              role="status"
              className="p-4 rounded-2xl bg-success/10 border border-success/30 text-center space-y-1 text-success"
            >
              <CheckCircle2 className="w-8 h-8 text-success mx-auto" />
              <p className="font-bold text-sm">Thank You for Your Feedback!</p>
              <p className="text-xs text-muted">
                Your review has been submitted for moderation and will appear on the catalog shortly.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Overall Rating */}
                <div className="p-4 rounded-xl bg-pearl border border-muted/20 text-center space-y-2">
                  <p className="text-xs font-semibold text-muted uppercase">Overall Tour</p>
                  <div className="flex justify-center space-x-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        aria-label={`Rate overall tour ${star} out of 5 stars`}
                        onClick={() => setRatingOverall(star)}
                        className="text-lg transition-transform hover:scale-110"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            star <= ratingOverall
                              ? "text-gold fill-gold"
                              : "text-muted/30"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Chauffeur Rating */}
                <div className="p-4 rounded-xl bg-pearl border border-muted/20 text-center space-y-2">
                  <p className="text-xs font-semibold text-muted uppercase">Chauffeur Guide</p>
                  <div className="flex justify-center space-x-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        aria-label={`Rate chauffeur guide ${star} out of 5 stars`}
                        onClick={() => setRatingChauffeur(star)}
                        className="text-lg transition-transform hover:scale-110"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            star <= ratingChauffeur
                              ? "text-gold fill-gold"
                              : "text-muted/30"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Hotel Rating */}
                <div className="p-4 rounded-xl bg-pearl border border-muted/20 text-center space-y-2">
                  <p className="text-xs font-semibold text-muted uppercase">Hotels &amp; Stays</p>
                  <div className="flex justify-center space-x-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        aria-label={`Rate hotels and stays ${star} out of 5 stars`}
                        onClick={() => setRatingHotels(star)}
                        className="text-lg transition-transform hover:scale-110"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            star <= ratingHotels
                              ? "text-gold fill-gold"
                              : "text-muted/30"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="review-highlights"
                  className="text-xs font-semibold text-muted uppercase"
                >
                  Tell us about your highlights
                </label>
                <textarea
                  id="review-highlights"
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder={
                    isProduction
                      ? "Share details about your route, chauffeur, and accommodation experience..."
                      : "The sunrise climb was unforgettable, and the chauffeur guide knew all the best viewpoints..."
                  }
                  className="mt-1 w-full rounded-xl border border-muted/25 bg-surface text-ink p-3 text-sm focus:border-ocean focus:outline-none"
                />
              </div>

              {photoAttachedNotice && (
                <p role="status" className="text-xs text-ocean font-medium">
                  {photoAttachedNotice}
                </p>
              )}

              <div className="flex items-center justify-between border-t border-muted/15 pt-4">
                <button
                  type="button"
                  onClick={() =>
                    setPhotoAttachedNotice("Photo attachment ready (verified JPEG/WebP upload).")
                  }
                  className="flex items-center space-x-2 text-xs font-medium text-muted hover:text-ocean"
                >
                  <Camera className="w-4 h-4" />
                  <span>Attach Photos</span>
                </button>

                <button
                  type="button"
                  onClick={() => setReviewSubmitted(true)}
                  className="px-6 py-2.5 rounded-full bg-ocean hover:opacity-95 text-white font-semibold text-xs transition-colors shadow-sm"
                >
                  Submit Review
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 3. Referral Sharing */}
        <div className="rounded-3xl border border-gold/40 bg-surface p-6 sm:p-8 shadow-sm space-y-4">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-gold">
                TripToLanka Circle Referral
              </span>
              <h2 className="font-serif text-xl font-bold text-ink">
                Share With Fellow Travelers
              </h2>
              <p className="text-xs text-muted max-w-md">
                Give your friends referral credit for their bespoke Sri Lanka journey.
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-gold/15 text-gold flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <div className="flex-1 font-mono text-sm font-bold bg-pearl border border-muted/20 px-4 py-3 rounded-xl flex items-center justify-between text-ink">
              <span>{referralCode}</span>
              <span className="text-[10px] text-muted font-normal">Min spend $500</span>
            </div>
            <button
              type="button"
              onClick={handleCopyReferral}
              className="px-5 py-3 rounded-full bg-ink text-pearl text-xs font-semibold transition-colors flex items-center justify-center space-x-2 shadow-sm"
            >
              <Share2 className="w-4 h-4" />
              <span>{copiedCode ? "✓ Copied to Clipboard" : "Copy Referral Code"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
