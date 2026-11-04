import Link from "next/link";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8 bg-pearl text-ink text-center">
      <div className="w-12 h-12 rounded-2xl bg-surface border border-muted/20 flex items-center justify-center text-ocean mb-6 shadow-sm">
        <Compass className="w-6 h-6 text-gold" />
      </div>
      <h1 className="font-serif text-4xl sm:text-5xl font-bold mb-4">Page Not Found</h1>
      <p className="text-muted max-w-md mb-8">
        We could not find the Sri Lanka journey page you were looking for.
      </p>
      <Link
        href="/"
        className="px-6 py-3 rounded-full bg-ocean text-white font-medium hover:opacity-90 transition-all shadow-sm"
      >
        Back to Home
      </Link>
    </main>
  );
}

