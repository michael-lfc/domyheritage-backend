import { stepDescriptions, stepTitles } from "../data";

interface ProgressHeaderProps {
  currentStep: number;
  totalSteps: number;
}

export default function ProgressHeader({
  currentStep,
  totalSteps,
}: ProgressHeaderProps) {
  const percentage = Math.round((currentStep / totalSteps) * 100);

  return (
    <div className="mb-8 md:mb-10">
      <div className="mb-3 flex items-end justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#00366c]">
            Step {currentStep} of {totalSteps}
          </span>

          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#191c1e] md:text-[32px] md:leading-10">
            {stepTitles[currentStep - 1]}
          </h1>

          <p className="mt-1 max-w-2xl text-sm leading-6 text-[#424751] md:text-base">
            {stepDescriptions[currentStep - 1]}
          </p>
        </div>

        <span className="shrink-0 text-xs font-medium text-[#424751]">
          {percentage}% Complete
        </span>
      </div>

      <div className="h-1 overflow-hidden rounded-full bg-[#e0e3e6]">
        <div
          className="h-full rounded-full bg-[#00366c] transition-all duration-500 ease-out"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
