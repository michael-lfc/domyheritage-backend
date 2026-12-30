import { CheckCircle2, X } from "lucide-react";

interface PublishSuccessModalProps {
  open: boolean;
  onClose: () => void;
  onDashboard: () => void;
}

export default function PublishSuccessModal({
  open,
  onClose,
  onDashboard,
}: PublishSuccessModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-5">
      <button
        type="button"
        aria-label="Close modal"
        onClick={onClose}
        className="absolute inset-0 bg-[#00366c]/40 backdrop-blur-sm"
      />

      <div className="relative z-10 w-full max-w-md rounded-[28px] border border-[#00366c]/10 bg-white p-8 text-center shadow-2xl">
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute right-5 top-5 rounded-full p-2 text-slate-400 hover:bg-slate-100"
        >
          <X size={18} />
        </button>

        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-[#fff0b8] text-[#795900]">
          <CheckCircle2 size={42} />
        </div>

        <h2 className="text-2xl font-bold text-[#00366c]">
          Submission Successful!
        </h2>

        <p className="mt-3 text-sm leading-6 text-slate-500">
          The Heritage Heights is now under review. Heritage AI is currently
          verifying your documents. You'll receive a notification as soon as
          it goes live.
        </p>

        <button
          type="button"
          onClick={onDashboard}
          className="mt-7 w-full rounded-xl bg-[#00366c] px-5 py-3.5 font-bold text-white hover:bg-[#0b4d91]"
        >
          View Dashboard
        </button>

        <button
          type="button"
          onClick={onClose}
          className="mt-3 text-sm font-semibold text-slate-500 hover:underline"
        >
          Close
        </button>
      </div>
    </div>
  );
}
