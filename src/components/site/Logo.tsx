import { useId } from "react";

import { cn } from "@/lib/utils";

/** Precision vector emblem matching the official CBC NEXUS logo (graduation cap + open book N + orbital swooshes). */
export function CbcNexusMark({ className }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const capTop = `${uid}-capTop`;
  const purple = `${uid}-purple`;
  const silver = `${uid}-silver`;
  const orbit = `${uid}-orbit`;
  const glow = `${uid}-glow`;

  return (
    <svg
      viewBox="0 0 220 156"
      fill="none"
      aria-hidden
      className={cn("shrink-0", className)}
    >
      <defs>
        <linearGradient id={capTop} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#F5D0FE" />
          <stop offset="22%" stopColor="#C084FC" />
          <stop offset="58%" stopColor="#8B2CF5" />
          <stop offset="100%" stopColor="#5B21B6" />
        </linearGradient>
        <linearGradient id={purple} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E879F9" />
          <stop offset="42%" stopColor="#9333EA" />
          <stop offset="100%" stopColor="#5B21B6" />
        </linearGradient>
        <linearGradient id={silver} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="68%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
        <linearGradient id={orbit} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#7E22CE" stopOpacity="0.1" />
          <stop offset="35%" stopColor="#C084FC" />
          <stop offset="70%" stopColor="#F0ABFC" />
          <stop offset="100%" stopColor="#9333EA" stopOpacity="0.25" />
        </linearGradient>
        <filter id={glow} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Luminous orbital swooshes wrapping the book */}
      <g filter={`url(#${glow})`}>
        <path
          d="M36 128 C12 119, 14 96, 48 80"
          stroke={`url(#${orbit})`}
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <path
          d="M168 38 C206 39, 212 66, 166 96"
          stroke={`url(#${orbit})`}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
      </g>
      <path
        d="M36 128 C48 135, 66 130, 82 118"
        stroke="#A855F7"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.7"
      />

      {/* Outer purple book cover & curved bottom spine */}
      <path
        d="M52 74 L32 126 C64 118, 90 124, 110 144 C130 124, 156 118, 188 126 L168 74 L156 79 L173 116 C146 111, 126 118, 110 135 C94 118, 74 111, 47 116 L64 79 Z"
        fill={`url(#${purple})`}
      />

      {/* Open book left & right silver-white pages */}
      <path
        d="M66 64 L50 112 C69 109, 86 112, 100 124 L102 118 C89 106, 74 102, 59 105 L72 68 Z"
        fill={`url(#${silver})`}
      />
      <path
        d="M68 62 L85 69 L85 102 L60 100 Z"
        fill={`url(#${silver})`}
      />
      <path
        d="M154 64 L170 112 C151 109, 134 112, 120 124 L118 118 C131 106, 146 102, 161 105 L148 68 Z"
        fill={`url(#${silver})`}
      />
      <path
        d="M152 62 L135 69 L135 102 L160 100 Z"
        fill={`url(#${silver})`}
      />

      {/* Center stylized interlocking N */}
      <path d="M88 73 L97 78 L97 119 L88 112 Z" fill={`url(#${purple})`} />
      <path d="M123 73 L133 65 L133 112 L123 119 Z" fill={`url(#${purple})`} />
      <path d="M88 73 L100 73 L132 108 L120 116 Z" fill={`url(#${silver})`} />
      <path d="M89 79 L97 79 L123 108 L123 115 Z" fill="#6D28D9" opacity="0.55" />
      <path d="M97 78 L124 108 L121 112 L94 82 Z" fill="#FFFFFF" />

      {/* Center bottom purple spine diamond */}
      <path d="M110 115 L124 125 L110 138 L96 125 Z" fill="#5B21B6" />

      {/* Crisp lower silver inner page highlights */}
      <path d="M53 114 C72 110, 88 114, 102 126 C87 118, 70 116, 51 119 Z" fill="#F8FAFC" />
      <path d="M167 114 C148 110, 132 114, 118 126 C133 118, 150 116, 169 119 Z" fill="#F8FAFC" />

      {/* Beveled Graduation Cap */}
      <path d="M110 14 L168 38 L110 58 L52 38 Z" fill={`url(#${capTop})`} />
      <path
        d="M110 14 L168 38 L161 40.5 L110 19.5 L59 40.5 L52 38 Z"
        fill="#FAE8FF"
        opacity="0.85"
      />
      {/* Cap crown (left lit / right shaded) */}
      <path d="M82 47 L110 57 L110 74 L82 62 Z" fill="#9333EA" />
      <path d="M138 47 L110 57 L110 74 L138 62 Z" fill="#5B21B6" />
      <path d="M82 47 L110 57 L138 47 L110 38 Z" fill="#C084FC" opacity="0.28" />

      {/* Tassel string, bead, and fringe on right */}
      <path d="M160 39 L160 58" stroke="#E879F9" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="160" cy="60" r="4.5" fill="#F0ABFC" />
      <circle cx="158.8" cy="58.6" r="1.4" fill="#FFFFFF" opacity="0.85" />
      <path d="M156 64 L164 64 L166.5 85 L153.5 85 Z" fill={`url(#${purple})`} />
      <path d="M158 66 L157.5 83 M160 66 L160 83 M162 66 L162.5 83" stroke="#E879F9" strokeWidth="0.9" opacity="0.65" />
    </svg>
  );
}

/** Mini graduation cap divider icon matching the stacked official brand lockup. */
function MiniCap() {
  return (
    <svg viewBox="0 0 28 18" fill="none" aria-hidden className="h-3.5 w-5 shrink-0">
      <path d="M14 1.5 L26 6.5 L14 11 L2 6.5 Z" fill="#A855F7" />
      <path d="M7 9.5 L14 12 L21 9.5 L21 13.5 C19 15 16.6 15.8 14 15.8 C11.4 15.8 9 15 7 13.5 Z" fill="#7C3AED" />
      <path d="M24 7.5 L24 14" stroke="#C084FC" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/** CBC NEXUS brand mark matching the official logo in horizontal or stacked lockups. */
export function Logo({
  className,
  showTagline = false,
  variant = "horizontal",
}: {
  className?: string;
  showTagline?: boolean;
  variant?: "horizontal" | "stacked";
}) {
  if (variant === "stacked") {
    return (
      <span className={cn("inline-flex flex-col items-center text-center", className)}>
        <CbcNexusMark className="h-24 w-32 drop-shadow-[0_0_24px_rgba(168,85,247,0.45)]" />
        <span className="mt-1 block whitespace-nowrap font-display text-3xl font-extrabold tracking-wide">
          <span className="bg-gradient-to-b from-white via-slate-100 to-slate-300 bg-clip-text text-transparent">
            CBC{" "}
          </span>
          <span className="bg-gradient-to-b from-fuchsia-400 via-purple-500 to-violet-700 bg-clip-text text-transparent">
            NEXUS
          </span>
        </span>
        {showTagline ? (
          <>
            <span className="mt-1 block whitespace-nowrap text-xs font-medium tracking-[0.28em] text-slate-200/90">
              Learn. Connect. Discover.
            </span>
            <span className="mt-2 flex w-48 items-center gap-2.5" aria-hidden>
              <span className="h-px flex-1 bg-gradient-to-r from-transparent to-purple-500/80" />
              <MiniCap />
              <span className="h-px flex-1 bg-gradient-to-l from-transparent to-purple-500/80" />
            </span>
          </>
        ) : null}
      </span>
    );
  }

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <CbcNexusMark className="h-10 w-13 drop-shadow-[0_0_12px_rgba(168,85,247,0.4)]" />
      <span className="min-w-0 leading-tight">
        <span className="block whitespace-nowrap font-display text-lg font-extrabold tracking-wide">
          <span className="bg-gradient-to-b from-white via-slate-100 to-slate-300 bg-clip-text text-transparent">
            CBC{" "}
          </span>
          <span className="bg-gradient-to-b from-fuchsia-400 via-purple-500 to-violet-600 bg-clip-text text-transparent">
            NEXUS
          </span>
        </span>
        {showTagline ? (
          <span className="block whitespace-nowrap text-[10.5px] font-medium tracking-[0.14em] text-slate-300/85">
            Learn. Connect. Discover.
          </span>
        ) : null}
      </span>
    </span>
  );
}
