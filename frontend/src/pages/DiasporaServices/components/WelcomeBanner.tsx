import React from "react";

interface WelcomeBannerProps {
  onNewInvestmentOpportunities?: () => void;
}

const WelcomeBanner: React.FC<WelcomeBannerProps> = ({
  onNewInvestmentOpportunities,
}) => {
  return (
    <section className="mb-10">
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#795900]">
            Diaspora Investor Portal
          </span>

          <h1 className="mt-2 max-w-3xl text-3xl font-bold leading-tight tracking-tight text-[#00366c] md:text-4xl">
            Monitoring your Heritage from afar
          </h1>

          <p className="mt-3 max-w-2xl text-base leading-7 text-[#424751] md:text-lg">
            Real-time oversight of your high-yield offshore properties and
            legal documentation.
          </p>
        </div>

        <button
          type="button"
          onClick={onNewInvestmentOpportunities}
          className="inline-flex w-fit items-center gap-2 rounded-xl bg-[#795900] px-5 py-3 text-sm font-semibold text-white shadow-md transition hover:opacity-90"
        >
          <span className="material-symbols-outlined text-[20px]">
            add_business
          </span>
          New Investment Path
        </button>
      </div>
    </section>
  );
};

export default WelcomeBanner;
