import type { AIVerificationStep as Step } from "../types";

interface AIVerificationStepProps {
  step: Step;
  isLast?: boolean;
}

export default function AIVerificationStep({
  step,
  isLast = false,
}: AIVerificationStepProps) {
  const isCompleted = step.status === "completed";
  const isActive = step.status === "active";

  return (
    <div className="relative flex gap-4">
      {!isLast && (
        <div
          className={`absolute left-[9px] top-7 h-[calc(100%-4px)] w-0.5 ${
            isCompleted
              ? "bg-primary"
              : "bg-surface-container-highest"
          }`}
        />
      )}

      <div className="relative z-10 flex shrink-0 flex-col items-center">
        <div
          className={`flex h-5 w-5 items-center justify-center rounded-full ${
            isCompleted
              ? "bg-primary ring-4 ring-primary/10"
              : isActive
                ? "border-[3px] border-primary bg-surface ring-4 ring-primary/10"
                : "bg-surface-container-highest"
          }`}
        >
          {isCompleted && (
            <span className="material-symbols-outlined text-[13px] font-bold text-white">
              check
            </span>
          )}

          {isActive && (
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
          )}
        </div>
      </div>

      <div className={`flex-1 ${isLast ? "pb-0" : "pb-7"}`}>
        <article
          className={`rounded-[20px] border p-5 transition-all ${
            isActive
              ? "border-2 border-primary bg-surface shadow-md"
              : isCompleted
                ? "border-outline-variant bg-surface-container-low"
                : "border-outline-variant bg-surface-container-lowest opacity-70"
          }`}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  isCompleted
                    ? "bg-primary text-white"
                    : isActive
                      ? "bg-primary/10 text-primary"
                      : "bg-surface-container text-on-surface-variant"
                }`}
              >
                <span className="material-symbols-outlined">
                  {step.icon}
                </span>
              </div>

              <div>
                <h3
                  className={`font-semibold ${
                    isActive || isCompleted
                      ? "text-primary"
                      : "text-on-surface-variant"
                  }`}
                >
                  {step.title}
                </h3>

                <p className="mt-1 text-xs font-medium text-on-surface-variant">
                  Step {step.number}
                </p>
              </div>
            </div>

            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
                isCompleted
                  ? "bg-primary/10 text-primary"
                  : isActive
                    ? "bg-primary-container text-on-primary-container"
                    : "bg-surface-container text-on-surface-variant"
              }`}
            >
              {isCompleted
                ? "Completed"
                : isActive
                  ? "Active"
                  : "Pending"}
            </span>
          </div>

          <p className="mt-4 text-sm leading-6 text-on-surface-variant">
            {step.description}
          </p>

          {isActive && (
            <div className="mt-5 flex items-center gap-2 rounded-xl bg-primary/5 px-4 py-3">
              <span className="material-symbols-outlined text-[19px] text-primary">
                info
              </span>

              <span className="text-xs font-medium text-on-surface-variant">
                Complete the available verification requirements to
                continue.
              </span>
            </div>
          )}
        </article>
      </div>
    </div>
  );
}
