import React from "react";
import { mortgageData } from "../data/mortgage";

interface MortgageSupportProps {
  onApply?: () => void;
}

const MortgageSupport: React.FC<MortgageSupportProps> = ({ onApply }) => {
  return (
    <section className="relative overflow-hidden rounded-[20px] bg-[#00366c] p-6 text-white shadow-xl">
      <div className="absolute -bottom-10 -right-10 opacity-10">
        <span className="material-symbols-outlined text-[160px]">
          account_balance
        </span>
      </div>

      <div className="relative z-10">
        <h2 className="text-2xl font-bold text-[#ffc641]">
          {mortgageData.title}
        </h2>

        <p className="mt-2 text-sm leading-6 text-[#d5e3ff]">
          {mortgageData.description}
        </p>

        <div className="mt-6 flex items-center justify-between gap-4 rounded-xl border border-white/20 bg-white/10 p-4">
          <div>
            <p className="text-[10px] uppercase opacity-70">
              Starting Rates
            </p>
            <p className="text-xl font-bold">
              {mortgageData.startingRate} APR
            </p>
          </div>

          <button
            type="button"
            onClick={onApply}
            className="rounded-lg bg-[#ffc641] px-4 py-2 text-sm font-semibold text-[#715300] transition hover:scale-105"
          >
            Apply Now
          </button>
        </div>
      </div>
    </section>
  );
};

export default MortgageSupport;
