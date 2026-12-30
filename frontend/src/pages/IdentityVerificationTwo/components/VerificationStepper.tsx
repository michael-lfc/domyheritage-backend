type VerificationStep = {
  number: number;
  label: string;
};

type VerificationStepperProps = {
  currentStep: number;
  steps?: VerificationStep[];
};

const defaultSteps: VerificationStep[] = [
  { number: 1, label: "Identity" },
  { number: 2, label: "Terms" },
  { number: 3, label: "Keys" },
];

export default function VerificationStepper({
  currentStep,
  steps = defaultSteps,
}: VerificationStepperProps) {
  return (
    <div className="relative flex w-full max-w-lg items-start justify-between px-4">
      <div
        aria-hidden="true"
        className="absolute left-8 right-8 top-4 h-1 rounded-full bg-[#e0e3e6]"
      />

      {steps.map((step) => {
        const active = step.number <= currentStep;

        return (
          <div
            key={step.number}
            className="relative z-10 flex flex-col items-center gap-2 bg-[#f7f9fc] px-2"
          >
            <div
              className={[
                "flex h-8 w-8 items-center justify-center rounded-full",
                "text-sm font-semibold ring-4 ring-[#f7f9fc]",
                active
                  ? "bg-[#00366c] text-white"
                  : "bg-[#e0e3e6] text-[#424751]",
              ].join(" ")}
            >
              {step.number}
            </div>

            <span
              className={[
                "text-xs font-medium leading-4",
                active ? "text-[#00366c]" : "text-[#424751]",
              ].join(" ")}
            >
              {step.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
