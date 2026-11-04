import React from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';

export default function PaymentSuccess() {
  const router = useRouter();
  const { session_id, ref } = router.query;

  return (
    <>
      <Head>
        <title>Booking Confirmed - Pearlians Luxury Safaris</title>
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
        <div className="bg-[#071908] border border-[#D4AF37]/35 rounded-2xl p-8 md:p-12 shadow-2xl">
          {/* Animated Success Badge */}
          <div className="w-20 h-20 bg-green-500/20 text-green-400 border border-green-500/40 rounded-full flex items-center justify-center mx-auto text-4xl mb-6 shadow-inner">
            ✓
          </div>

          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-white mb-3">
            Expedition Reserved & Confirmed!
          </h1>
          <p className="text-[#D4AF37] font-medium mb-6">
            Your Pearlians Sri Lanka luxury expedition has been locked and allocated.
          </p>

          <p className="text-sm text-gray-300 mb-8 leading-relaxed">
            A confirmation receipt and official digital safari voucher have been dispatched.
            Our senior naturalists look forward to welcoming you to the wilderness of Sri Lanka!
          </p>

          {(ref || session_id) && (
            <div className="mb-8 p-3 rounded-lg bg-black/40 border border-white/10 text-xs text-gray-400 font-mono break-all text-left">
              {ref && (
                <div className="mb-1">
                  <span className="text-[#D4AF37] font-bold">Booking Reference: </span>
                  <span className="text-white font-mono">{ref}</span>
                </div>
              )}
              {session_id && (
                <div>
                  <span className="text-gray-500 block mb-0.5">Payment Session ID:</span>
                  {session_id}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/"
              className="w-full sm:w-auto px-6 py-3 rounded-lg bg-[#D4AF37] hover:bg-yellow-400 text-black font-semibold text-sm transition-colors shadow-md"
            >
              Return to Pearlians Platform
            </Link>
            {ref && (
              <Link
                href={`/verify/${ref}`}
                className="w-full sm:w-auto px-6 py-3 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold text-sm transition-colors border border-white/10"
              >
                View Digital Voucher
              </Link>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
