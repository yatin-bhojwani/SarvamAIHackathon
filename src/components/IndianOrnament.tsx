"use client";

import type { ExerciseMotion, ThaliItem } from "@/lib/types";

/** Rotating classical 12-petal Indian Surya/Lotus mandala watermark */
export function SuryaMandala({ className = "h-40 w-40" }: { className?: string }) {
  const petals = Array.from({ length: 12 }, (_, i) => i * 30);
  return (
    <svg viewBox="0 0 200 200" fill="none" className={className} aria-hidden="true">
      <circle cx="100" cy="100" r="92" stroke="#F5B82E" strokeWidth="1.2" strokeDasharray="4 6" opacity="0.55" />
      <circle cx="100" cy="100" r="74" stroke="#E88D14" strokeWidth="1" opacity="0.45" />
      {petals.map((deg) => (
        <g key={deg} transform={`rotate(${deg} 100 100)`}>
          <path
            d="M100 14 C112 36, 112 58, 100 72 C88 58, 88 36, 100 14 Z"
            fill="#F5B82E"
            fillOpacity="0.22"
            stroke="#F5B82E"
            strokeWidth="1.2"
            strokeOpacity="0.65"
          />
        </g>
      ))}
      <circle cx="100" cy="100" r="24" fill="#C83E2B" fillOpacity="0.35" stroke="#F5B82E" strokeWidth="2" />
      <circle cx="100" cy="100" r="10" fill="#F5B82E" fillOpacity="0.85" />
    </svg>
  );
}

/** Ornamental Rajput scalloped border divider */
export function ToranDivider() {
  return (
    <div className="w-full overflow-hidden leading-none" aria-hidden="true">
      <svg viewBox="0 0 1200 26" preserveAspectRatio="none" className="h-5 w-full">
        <defs>
          <pattern id="scallop-toran" x="0" y="0" width="60" height="26" patternUnits="userSpaceOnUse">
            <path d="M0 0 H60 V10 Q45 26 30 10 Q15 26 0 10 Z" fill="#C83E2B" fillOpacity="0.92" />
            <path d="M0 10 Q15 24 30 10 Q45 24 60 10" fill="none" stroke="#F5B82E" strokeWidth="2.5" />
            <circle cx="15" cy="15" r="2.2" fill="#FFFDF7" />
            <circle cx="45" cy="15" r="2.2" fill="#FFFDF7" />
          </pattern>
        </defs>
        <rect width="1200" height="26" fill="url(#scallop-toran)" />
      </svg>
    </div>
  );
}

/** Animated Illustrated Classical Vyayam Courtyard Figure inside a Jharokha Arch */
export function VyayamCourtyardScene({
  motion,
  isRunning,
  progressPct,
  secondsLeft,
}: {
  motion: ExerciseMotion;
  isRunning: boolean;
  progressPct: number;
  secondsLeft: number;
}) {
  const animClass = !isRunning
    ? ""
    : motion === "baithak" || motion === "jacks"
      ? "animate-vyayam-baithak"
      : motion === "dand" || motion === "plank"
        ? "animate-vyayam-dand"
        : "animate-vyayam-surya";

  const radius = 92;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - Math.max(0, Math.min(1, progressPct)));

  return (
    <div className="relative mx-auto flex h-64 w-64 items-center justify-center sm:h-72 sm:w-72">
      {/* Glowing saffron halo */}
      <div
        className="absolute inset-4 rounded-full bg-gradient-to-b from-amber-400/25 via-orange-500/15 to-transparent blur-xl"
        aria-hidden="true"
      />

      <svg viewBox="0 0 240 240" className="relative h-full w-full" aria-hidden="true">
        {/* Jharokha arched temple alcove */}
        <path
          d="M44 212 V112 Q44 58 120 34 Q196 58 196 112 V212 Z"
          fill="#1B3C59"
          stroke="#F5B82E"
          strokeWidth="2.5"
        />
        {/* Rising golden sun inside arch */}
        <circle cx="120" cy="118" r="46" fill="#F5B82E" fillOpacity="0.22" />
        <circle cx="120" cy="118" r="32" fill="#E88D14" fillOpacity="0.32" />

        {/* Courtyard sandstone floor */}
        <path d="M46 184 H194 V210 H46 Z" fill="#C83E2B" fillOpacity="0.35" />
        <line x1="46" y1="184" x2="194" y2="184" stroke="#F5B82E" strokeWidth="1.5" />

        {/* Illustrated Vyayam figure tailored to movement type */}
        <g className={animClass}>
          {motion === "dand" || motion === "plank" ? (
            <g stroke="#FFFDF7" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
              {/* Head */}
              <circle cx="158" cy="144" r="10" fill="#F5B82E" stroke="#FFFDF7" strokeWidth="2.5" />
              {/* Torso & arms in Dand/Plank */}
              <path d="M148 150 L102 160 L66 178" />
              <path d="M142 152 L148 180" />
              <path d="M132 154 L136 180" />
              {/* Saffron dhoti accent */}
              <path d="M114 157 L96 164" stroke="#E88D14" strokeWidth="9" />
            </g>
          ) : motion === "baithak" ? (
            <g stroke="#FFFDF7" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
              <circle cx="120" cy="96" r="11" fill="#F5B82E" stroke="#FFFDF7" strokeWidth="2.5" />
              {/* Torso */}
              <path d="M120 109 L120 144" />
              {/* Arms reaching forward for balance */}
              <path d="M120 118 L154 124" />
              <path d="M120 118 L88 124" />
              {/* Deep Indian Baithak legs */}
              <path d="M120 144 L98 160 L102 182" />
              <path d="M120 144 L142 160 L138 182" />
              <path d="M111 142 L129 142" stroke="#E88D14" strokeWidth="10" />
            </g>
          ) : (
            /* Surya Namaskar / Tall Reach / Stretch */
            <g stroke="#FFFDF7" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
              <circle cx="120" cy="94" r="11" fill="#F5B82E" stroke="#FFFDF7" strokeWidth="2.5" />
              {/* Raised Namaskar arms */}
              <path d="M120 112 L94 82 L114 66" />
              <path d="M120 112 L146 82 L126 66" />
              {/* Upright torso & grounded legs */}
              <path d="M120 106 L120 148" />
              <path d="M120 148 L106 182" />
              <path d="M120 148 L134 182" />
              <path d="M112 146 L128 146" stroke="#E88D14" strokeWidth="10" />
            </g>
          )}
        </g>

        {/* Brass Countdown Ring */}
        <circle cx="120" cy="120" r={radius} stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="7" fill="none" />
        <circle
          cx="120"
          cy="120"
          r={radius}
          stroke="#F5B82E"
          strokeWidth="7"
          strokeLinecap="round"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          transform="rotate(-90 120 120)"
          className="transition-all duration-300"
        />
      </svg>

      {/* Countdown badge at arch foot */}
      <div className="absolute -bottom-2 rounded-full border-2 border-[#F5B82E] bg-[#0e1e38] px-4 py-1 text-center shadow-md">
        <span className="font-display text-2xl tracking-wider text-[#F5B82E]">
          00:{String(secondsLeft).padStart(2, "0")}
        </span>
      </div>
    </div>
  );
}

/** Illustrated Brass Indian Thali visualizing actual protein, carbs, and balance */
export function BrassThaliVisual({
  proteinGrams,
  carbsGrams,
  caloriesEst,
  items,
}: {
  proteinGrams: number;
  carbsGrams: number;
  caloriesEst: number;
  items: ThaliItem[];
}) {
  const totalMacros = Math.max(1, proteinGrams + carbsGrams);
  const proteinPct = Math.round((proteinGrams / totalMacros) * 100);
  const katoriColors = ["#157A54", "#E88D14", "#C83E2B", "#184E68"];

  return (
    <div className="relative mx-auto flex flex-col items-center">
      <svg viewBox="0 0 260 260" className="h-56 w-56 drop-shadow-md sm:h-60 sm:w-60" aria-hidden="true">
        {/* Outer hammered brass thali rim */}
        <defs>
          <radialGradient id="brass-plate" cx="40%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#FBE5A2" />
            <stop offset="60%" stopColor="#DFAD4C" />
            <stop offset="100%" stopColor="#A9741D" />
          </radialGradient>
        </defs>
        <circle cx="130" cy="130" r="122" fill="url(#brass-plate)" stroke="#8C5B12" strokeWidth="3" />
        <circle cx="130" cy="130" r="108" fill="#FFFDF7" stroke="#C9922E" strokeWidth="2" />
        <circle cx="130" cy="130" r="102" fill="none" stroke="#E88D14" strokeWidth="1" strokeDasharray="3 5" opacity="0.55" />

        {/* 4 small Indian Katoris around the upper rim */}
        {[
          { cx: 84, cy: 78, label: items[0]?.name?.slice(0, 7) || "Dal" },
          { cx: 130, cy: 62, label: items[1]?.name?.slice(0, 7) || "Sabzi" },
          { cx: 176, cy: 78, label: items[2]?.name?.slice(0, 7) || "Protein" },
        ].map((k, idx) => (
          <g key={idx}>
            <circle cx={k.cx} cy={k.cy} r="24" fill="url(#brass-plate)" stroke="#9B6A1A" strokeWidth="1.5" />
            <circle cx={k.cx} cy={k.cy} r="19" fill={katoriColors[idx]} fillOpacity="0.88" />
            <text
              x={k.cx}
              y={k.cy + 4}
              textAnchor="middle"
              fill="#FFFDF7"
              fontSize="9.5"
              fontWeight="700"
            >
              {k.label}
            </text>
          </g>
        ))}

        {/* Center main plate summary */}
        <circle cx="130" cy="156" r="46" fill="#FAF1E1" stroke="#C9922E" strokeWidth="2" />
        <text x="130" y="148" textAnchor="middle" fill="#157A54" fontSize="22" fontWeight="800">
          {proteinGrams}g
        </text>
        <text x="130" y="164" textAnchor="middle" fill="#6B4E3D" fontSize="10" fontWeight="700">
          PROTEIN ({proteinPct}%)
        </text>
        <text x="130" y="182" textAnchor="middle" fill="#24140D" fontSize="11" fontWeight="600">
          ~{caloriesEst} kcal
        </text>
      </svg>
    </div>
  );
}
