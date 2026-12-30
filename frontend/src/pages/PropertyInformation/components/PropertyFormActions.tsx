import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";

interface PropertyFormActionsProps {
  currentStep: number;
  totalSteps: number;
  onBack: () => void;
  onNext: () => void;
}

export default function PropertyFormActions({
  currentStep,
  totalSteps,
  onBack,
  onNext,
}: PropertyFormActionsProps) {
  const isLastStep = currentStep === totalSteps;

  return (
    <div className="mt-8 flex items-center justify-between gap-4 border-t border-[#e0e3e6] pt-6">
      <button
        type="button"
        onClick={onBack}
        disabled={currentStep === 1}
        className="inline-flex items-center gap-2 rounded-xl border border-[#00366c] px-4 py-3 text-sm font-semibold text-[#00366c] transition hover:bg-[#f2f4f7] disabled:pointer-events-none disabled:invisible"
      >
        <ArrowLeft size={17} />
        Back
      </button>

      <button
        type={isLastStep ? "submit" : "button"}
        onClick={!isLastStep ? onNext : undefined}
        className="inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-[#0b4d91] active:scale-[0.98]"
      >
        {isLastStep ? (
          <>
            List Property
            <CheckCircle2 size={17} />
          </>
        ) : (
          <>
            Continue
            <ArrowRight size={17} />
          </>
        )}
      </button>
    </div>
  );
}
