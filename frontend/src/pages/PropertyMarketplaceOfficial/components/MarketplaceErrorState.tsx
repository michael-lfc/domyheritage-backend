import { RefreshCcw } from "lucide-react";

interface MarketplaceErrorStateProps {
  message: string;
  onRetry: () => void;
}

const MarketplaceErrorState = ({
  message,
  onRetry,
}: MarketplaceErrorStateProps) => {
  return (
    <div className="rounded-2xl border border-red-200 bg-white px-6 py-14 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
        <RefreshCcw size={21} />
      </div>

      <h3 className="mt-4 text-lg font-bold text-slate-900">
        We couldn't load the marketplace
      </h3>

      <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-500">
        {message}
      </p>

      <button
        type="button"
        onClick={onRetry}
        className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
      >
        <RefreshCcw size={16} />
        Try Again
      </button>
    </div>
  );
};

export default MarketplaceErrorState;
