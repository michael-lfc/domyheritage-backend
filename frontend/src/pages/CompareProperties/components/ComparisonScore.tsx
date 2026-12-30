interface ComparisonScoreProps {
  score: number | null;
  description: string;
}

export default function ComparisonScore({
  score,
  description,
}: ComparisonScoreProps) {
  const safeScore =
    score !== null && Number.isFinite(score)
      ? Math.max(0, Math.min(100, score))
      : 0;

  const circumference = 175.93;
  const offset =
    circumference - (safeScore / 100) * circumference;

  return (
    <div className="flex flex-col items-center justify-center p-5 sm:p-6">
      <div className="relative h-20 w-20">
        <svg
          className="h-full w-full -rotate-90"
          viewBox="0 0 64 64"
          aria-hidden="true"
        >
          <circle
            cx="32"
            cy="32"
            r="28"
            fill="transparent"
            stroke="#e2e8f0"
            strokeWidth="4"
          />
          {score !== null && (
            <circle
              cx="32"
              cy="32"
              r="28"
              fill="transparent"
              stroke="#00366c"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
            />
          )}
        </svg>

        <span className="absolute inset-0 flex items-center justify-center text-lg font-bold text-[#00366c]">
          {score !== null ? Math.round(safeScore) : "—"}
        </span>
      </div>

      <p className="mt-2 text-center text-[11px] font-semibold text-[#424751]">
        {description}
      </p>
    </div>
  );
}
