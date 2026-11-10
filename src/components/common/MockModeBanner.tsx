import React from "react";

export function MockModeBanner() {
  const isMock = process.env.MOCK_MODE === "true";
  const isProd = process.env.APP_ENV === "production";

  if (!isMock || isProd) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Demo Environment Notice"
      className="sticky top-0 z-[100] w-full bg-amber-500 text-slate-950 font-sans font-semibold text-xs sm:text-sm px-4 py-2 border-b border-amber-600 shadow-md flex items-center justify-center gap-2 select-none"
    >
      <svg
        className="w-4 h-4 text-slate-950 shrink-0"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
      <span className="text-center tracking-wide">
        Demo environment. All data is mock. Do not enter real personal information.
      </span>
    </div>
  );
}
