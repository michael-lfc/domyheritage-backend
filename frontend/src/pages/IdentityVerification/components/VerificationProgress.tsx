import type { VerificationStep } from "../types";

const steps: VerificationStep[] = [
  {
    id: 1,
    label: "Basic Info",
    status: "complete",
  },
  {
    id: 2,
    label: "Documents",
    status: "current",
  },
  {
    id: 3,
    label: "Security Scan",
    status: "upcoming",
  },
  {
    id: 4,
    label: "Review",
    status: "upcoming",
  },
];

export default function VerificationProgress() {
  return (
    <section
      aria-label="Verification progress"
      className="mb-8 sm:mb-10"
    >
      <div className="relative flex items-start justify-between">
        <div className="absolute left-0 right-0 top-5 h-0.5 bg-[#c2c6d2]" />

        <div className="absolute left-0 top-5 h-0.5 w-1/2 bg-[#00366c]" />

        {steps.map((step) => {
          const isComplete = step.status === "complete";
          const isCurrent = step.status === "current";

          return (
            <div
              key={step.id}
              className="relative z-10 flex min-w-0 flex-1 flex-col items-center gap-2"
            >
              <div
                className={[
                  "flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold transition",
                  isComplete || isCurrent
                    ? "bg-[#00366c] text-white"
                    : "bg-[#e6e8eb] text-[#424751]",
                  isCurrent
                    ? "ring-4 ring-[#d5e3ff]"
                    : "",
                ].join(" ")}
              >
                {isComplete ? (
                  <span
                    className="material-symbols-outlined text-[20px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    check
                  </span>
                ) : (
                  step.id
                )}
              </div>

              <span
                className={[
                  "text-center text-[11px] leading-4 sm:text-xs",
                  isComplete || isCurrent
                    ? "font-semibold text-[#00366c]"
                    : "font-medium text-[#737782]",
                ].join(" ")}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
