interface AIVerificationProgressProps {
  completedSteps: number;
  totalSteps: number;
}

export default function AIVerificationProgress({
  completedSteps,
  totalSteps,
}: AIVerificationProgressProps) {
  const safeTotal = Math.max(totalSteps, 1);
  const safeCompleted = Math.min(
    Math.max(completedSteps, 0),
    safeTotal,
  );

  const percentage = Math.round(
    (safeCompleted / safeTotal) * 100,
  );

  return (
    <section className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-on-surface">
            Verification progress
          </p>

          <p className="mt-1 text-sm text-on-surface-variant">
            {safeCompleted} of {safeTotal} checks completed
          </p>
        </div>

        <span className="text-sm font-bold text-primary">
          {percentage}%
        </span>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-surface-container-highest">
        <div
          className="h-full rounded-full bg-primary transition-all duration-500"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </section>
  );
}
