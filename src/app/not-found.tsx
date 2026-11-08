import Link from "next/link";
import { Compass, Sparkles, MapPin } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-6 bg-pearl text-ink text-center">
      <div className="max-w-md w-full p-8 sm:p-10 rounded-3xl bg-surface border border-muted/20 shadow-sm space-y-6">
        <div className="w-14 h-14 rounded-2xl bg-ocean/10 text-ocean mx-auto flex items-center justify-center">
          <Compass className="w-7 h-7 text-ocean" />
        </div>
        <div className="space-y-2">
          <h1 className="font-serif text-3xl font-bold tracking-tight text-ink">Page Not Found</h1>
          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            We could not find the journey page or destination guide you were looking for. Let&apos;s get you back on route.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            href="/plan"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-ocean text-white text-xs font-semibold hover:opacity-95 transition-all shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Plan Bespoke Tour</span>
          </Link>
          <Link
            href="/packages"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full border border-muted/20 hover:bg-pearl text-ink text-xs font-semibold transition-colors"
          >
            <MapPin className="w-3.5 h-3.5 text-ocean" />
            <span>Explore Packages</span>
          </Link>
        </div>
        <div className="pt-2 border-t border-muted/15">
          <Link href="/" className="text-xs text-muted hover:text-ink transition-colors">
            &larr; Return to Homepage
          </Link>
        </div>
      </div>
    </main>
  );
}

