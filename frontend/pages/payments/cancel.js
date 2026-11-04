import React from 'react';
import Head from 'next/head';
import Link from 'next/link';

export default function PaymentCancel() {
  return (
    <>
      <Head>
        <title>Payment Cancelled - Pearlians Luxury Safaris</title>
      </Head>
      <header className="sticky top-0 z-40 w-full backdrop-blur-md bg-[#050d06]/90 border-b border-[#D4AF37]/20">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <span className="text-3xl">🇱🇰</span>
            <div>
              <span className="text-xl font-serif font-bold text-white tracking-wide block leading-none">
                Pearlians
              </span>
              <span className="text-[10px] text-[#D4AF37] tracking-[0.25em] font-sans uppercase">
                Luxury Safaris & Expeditions
              </span>
            </div>
          </Link>
          <Link
            href="/"
            className="text-xs text-[#D4AF37] hover:text-white transition-colors font-semibold tracking-wider"
          >
            RETURN TO PORTAL →
          </Link>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-20 text-center">
        <div className="bg-[#071908] border border-red-500/30 rounded-2xl p-8 md:p-12 shadow-2xl">
          <div className="w-20 h-20 bg-red-500/20 text-red-400 border border-red-500/40 rounded-full flex items-center justify-center mx-auto text-4xl mb-6 shadow-inner">
            ✕
          </div>

          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-white mb-3">
            Payment Cancelled
          </h1>
          <p className="text-gray-300 font-medium mb-6">
            The checkout session was cancelled. No charges were made to your payment method.
          </p>

          <p className="text-sm text-gray-400 mb-8 leading-relaxed">
            If you experienced an issue during checkout or wish to change your dates or group size,
            feel free to browse our signature safaris and restart your reservation anytime.
          </p>

          <div className="flex justify-center">
            <Link
              href="/"
              className="px-6 py-3 rounded-lg bg-[#D4AF37] hover:bg-yellow-400 text-black font-semibold text-sm transition-colors shadow-md"
            >
              Return to Safari Experiences
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}
