import { ArrowRight, Sparkles } from "lucide-react";
import { premiumInsight } from "../data/insights";
import Property3DViewer from "./Property3DViewer";

const PremiumInsight = () => {
  return (
    <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-amber-500 via-yellow-500 to-yellow-600 p-6 text-white shadow-2xl">
      <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold uppercase tracking-widest backdrop-blur">
        <Sparkles className="h-4 w-4" />
        Premium Insight
      </div>

      <div className="mb-6 overflow-hidden rounded-2xl bg-black/10 backdrop-blur">
        <Property3DViewer />
      </div>

      <h2 className="text-2xl font-bold">
        {premiumInsight.title}
      </h2>

      <p className="mt-4 text-sm leading-7 text-white/90">
        {premiumInsight.description}
      </p>

      <button
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-white py-3 font-semibold text-amber-600 transition hover:scale-[1.02]"
      >
        {premiumInsight.button}

        <ArrowRight className="h-5 w-5" />
      </button>
    </div>
  );
};

export default PremiumInsight;
