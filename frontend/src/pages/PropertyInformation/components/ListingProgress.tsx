interface ListingProgressProps {
  currentStep: number;
  totalSteps: number;
  title: string;
}

export default function ListingProgress({
  currentStep,
  totalSteps,
  title,
}: ListingProgressProps) {
  const percentage = Math.round((currentStep / totalSteps) * 100);

  return (
    <div className="mb-8 md:mb-10">
      <div className="mb-2 flex items-end justify-between gap-4">
        <div>
          <span className="text-sm font-semibold uppercase tracking-wider text-primary">
            Step {currentStep} of {totalSteps}
          </span>

          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 md:text-[32px]">
            {title}
          </h1>
        </div>

        <span className="shrink-0 text-xs font-medium text-slate-500">
          {percentage}% Complete
        </span>
      </div>

      <div className="h-1 overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-primary transition-all duration-500 ease-out"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
