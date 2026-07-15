import { cn } from "@/lib/utils";

/**
 * Pixel the console — the little guy who walks kids through publishing a game.
 * His eyes follow the step: happy → focused → cheering.
 */
export function KidMascot({
  mood = "happy",
  className,
}: {
  mood?: "happy" | "focused" | "cheer";
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={cn("size-14 shrink-0", className)}
      role="img"
      aria-label="Mascote do Parke Games"
    >
      {/* antenna */}
      <line
        x1="32"
        y1="10"
        x2="32"
        y2="18"
        stroke="var(--color-kid-ink)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle
        cx="32"
        cy="7"
        r="4"
        fill="var(--color-kid-sun)"
        stroke="var(--color-kid-ink)"
        strokeWidth="3"
      />

      {/* body */}
      <rect
        x="8"
        y="18"
        width="48"
        height="38"
        rx="12"
        fill="var(--color-kid-grape)"
        stroke="var(--color-kid-ink)"
        strokeWidth="3"
      />

      {/* screen */}
      <rect
        x="16"
        y="26"
        width="32"
        height="20"
        rx="7"
        fill="var(--color-kid-paper)"
        stroke="var(--color-kid-ink)"
        strokeWidth="3"
      />

      {/* eyes */}
      {mood === "cheer" ? (
        <>
          <path
            d="M22 38 q4 -6 8 0"
            fill="none"
            stroke="var(--color-kid-ink)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M34 38 q4 -6 8 0"
            fill="none"
            stroke="var(--color-kid-ink)"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <circle
            cx="26"
            cy="35"
            r={mood === "focused" ? 2.5 : 3.5}
            fill="var(--color-kid-ink)"
          />
          <circle
            cx="38"
            cy="35"
            r={mood === "focused" ? 2.5 : 3.5}
            fill="var(--color-kid-ink)"
          />
        </>
      )}

      {/* arms */}
      <path
        d="M8 34 q-6 2 -5 8"
        fill="none"
        stroke="var(--color-kid-ink)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d={mood === "cheer" ? "M56 34 q7 -3 7 -10" : "M56 34 q6 2 5 8"}
        fill="none"
        stroke="var(--color-kid-ink)"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
