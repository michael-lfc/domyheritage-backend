import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  Home,
  KeyRound,
  Menu,
  ShieldCheck,
  X,
} from "lucide-react";

type ListingCategory = "buy" | "lease" | "rent";

type ListingOptionProps = {
  icon: typeof Home;
  title: string;
  description: string;
  feeLabel: string;
  feeValue: string;
  commissionLabel: string;
  commissionValue: string;
  featured?: boolean;
  buttonLabel: string;
  variant: "primary" | "secondary" | "outline";
  onSelect: () => void;
};

const LISTING_CATEGORIES: Record<string, ListingCategory> = {
  Sell: "buy",
  Lease: "lease",
  Rent: "rent",
};

function ListingOption({
  icon: Icon,
  title,
  description,
  feeLabel,
  feeValue,
  commissionLabel,
  commissionValue,
  featured,
  buttonLabel,
  variant,
  onSelect,
}: ListingOptionProps) {
  const buttonClass =
    variant === "primary"
      ? "bg-[#00366c] text-white hover:bg-[#0b4d91]"
      : variant === "secondary"
        ? "bg-[#ffc641] text-[#261a00] shadow-md hover:bg-[#f6be39]"
        : "border-2 border-[#00366c] text-[#00366c] hover:bg-[#00366c]/5";

  return (
    <article
      className={`group relative flex flex-col rounded-[20px] border bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:border-[#00366c] hover:shadow-[0_20px_40px_rgba(0,54,108,0.08)] ${
        featured
          ? "border-[1.5px] border-[#ffc641]"
          : "border-[#c2c6d2]"
      }`}
    >
      {featured && (
        <span className="absolute right-0 top-0 rounded-bl-xl bg-[#ffc641] px-4 py-1 text-[12px] font-bold uppercase tracking-wider text-[#261a00]">
          Most Popular
        </span>
      )}

      <div
        className={`mb-6 flex h-14 w-14 items-center justify-center rounded-xl ${
          featured ? "bg-[#ffc641]/20" : "bg-[#0b4d91]/10"
        }`}
      >
        <Icon
          className={`h-7 w-7 ${
            featured ? "text-[#795900]" : "text-[#00366c]"
          }`}
        />
      </div>

      <h2 className="mb-2 text-2xl font-semibold leading-8 text-[#00366c]">
        {title}
      </h2>

      <p className="mb-6 flex-grow text-base leading-6 text-[#424751]">
        {description}
      </p>

      <div className="mb-6 rounded-lg bg-[#f2f4f7] p-4">
        <div className="mb-1 flex items-center justify-between gap-4">
          <span className="text-xs font-medium text-[#424751]">
            {feeLabel}
          </span>

          <span
            className={`text-sm font-semibold ${
              featured ? "text-[#795900]" : "text-[#00366c]"
            }`}
          >
            {feeValue}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="text-xs font-medium text-[#424751]">
            {commissionLabel}
          </span>

          <span
            className={`text-sm font-semibold ${
              featured ? "text-[#795900]" : "text-[#00366c]"
            }`}
          >
            {commissionValue}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onSelect}
        className={`flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold transition-all active:scale-[0.98] ${buttonClass}`}
      >
        {buttonLabel}
        <ArrowRight className="h-4 w-4" />
      </button>
    </article>
  );
}

export default function SelectListingType() {
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const handleSelect = (listingType: string) => {
    setSelected(listingType);
  };

  const handleContinue = () => {
    if (!selected) {
      return;
    }

    const category = LISTING_CATEGORIES[selected];

    if (!category) {
      return;
    }

    sessionStorage.setItem(
      "property_listing_category",
      category,
    );

    navigate(`/create-property?category=${category}`);
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] font-sans text-[#191c1e]">
      <header className="sticky top-0 z-50 flex w-full items-center justify-between border-b border-[#c2c6d2] bg-white/80 px-5 py-2 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <button
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((open) => !open)}
            className="rounded-full p-2 text-[#00366c] hover:bg-[#eceef1]"
          >
            {menuOpen ? (
              <X className="h-6 w-6" />
            ) : (
              <Menu className="h-6 w-6" />
            )}
          </button>

          <Link to="/" className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#00366c] text-lg font-bold text-white">
              D
            </div>

            <span className="text-xl font-bold text-[#00366c]">
              DomyHeritage
            </span>
          </Link>
        </div>

        <div className="hidden items-center gap-2 rounded-full border border-[#c2c6d2] bg-[#eceef1] px-2 py-1 md:flex">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0b4d91] text-xs font-bold text-white">
            HM
          </span>

          <span className="pr-2 text-sm font-semibold">
            Heritage Member
          </span>
        </div>
      </header>

      {menuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/20"
          onClick={() => setMenuOpen(false)}
        >
          <aside
            className="h-full w-80 border-r border-[#c2c6d2] bg-white p-5 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#00366c] font-bold text-white">
                D
              </div>

              <span className="text-lg font-bold text-[#00366c]">
                DomyHeritage
              </span>
            </div>

            <nav className="space-y-1">
              <Link
                to="/dashboard"
                className="block rounded-lg px-4 py-3 text-[#424751] hover:bg-[#eceef1]"
                onClick={() => setMenuOpen(false)}
              >
                Dashboard
              </Link>

              <Link
                to="/properties"
                className="block rounded-lg bg-[#0b4d91] px-4 py-3 font-bold text-white"
                onClick={() => setMenuOpen(false)}
              >
                Properties
              </Link>

              <Link
                to="/invest"
                className="block rounded-lg px-4 py-3 text-[#424751] hover:bg-[#eceef1]"
                onClick={() => setMenuOpen(false)}
              >
                Investment Opportunities
              </Link>

              <Link
                to="/transactions"
                className="block rounded-lg px-4 py-3 text-[#424751] hover:bg-[#eceef1]"
                onClick={() => setMenuOpen(false)}
              >
                Transactions
              </Link>

              <Link
                to="/help"
                className="mt-5 block border-t border-[#c2c6d2] px-4 pt-5 text-[#424751]"
                onClick={() => setMenuOpen(false)}
              >
                Support
              </Link>
            </nav>
          </aside>
        </div>
      )}

      <main className="flex min-h-[calc(100vh-57px)] flex-col items-center px-5 py-10 pb-28 md:px-12 md:py-16">
        <section className="mb-10 w-full max-w-[1280px] text-center">
          <h1 className="mb-2 text-3xl font-bold tracking-tight text-[#00366c] md:text-[40px] md:leading-[48px]">
            List Your Property
          </h1>

          <p className="mx-auto max-w-2xl text-lg leading-7 text-[#424751]">
            Choose the best path for your asset. Whether you're looking for a
            permanent sale or recurring returns, our premium network ensures
            maximum visibility.
          </p>
        </section>

        <section className="mb-10 grid w-full max-w-[1280px] grid-cols-1 gap-6 md:grid-cols-3">
          <ListingOption
            icon={Home}
            title="Sell"
            description="Maximize your capital with our institutional-grade sales platform. Premium listings include professional staging, high-res media, and global exposure to accredited investors."
            feeLabel="Listing Fee"
            feeValue="0.5% of value"
            commissionLabel="Success Commission"
            commissionValue="2.0%"
            buttonLabel="Create Sales Listing"
            variant="primary"
            onSelect={() => handleSelect("Sell")}
          />

          <ListingOption
            icon={BriefcaseBusiness}
            title="Lease"
            description="Ideal for commercial or high-end residential long-term commitments. Benefit from our rigorous tenant vetting and legal contract framework."
            feeLabel="Onboarding Fee"
            feeValue="$299 Fixed"
            commissionLabel="Service Fee"
            commissionValue="5% Monthly"
            featured
            buttonLabel="Start Leasing Path"
            variant="secondary"
            onSelect={() => handleSelect("Lease")}
          />

          <ListingOption
            icon={KeyRound}
            title="Rent"
            description="Short to medium-term residential rentals. Quick listing process with automated calendar management and secure payment processing."
            feeLabel="Listing Fee"
            feeValue="Free"
            commissionLabel="Processing Fee"
            commissionValue="3% per booking"
            buttonLabel="Post Rental"
            variant="outline"
            onSelect={() => handleSelect("Rent")}
          />
        </section>

        <section className="flex w-full max-w-[1280px] flex-col gap-8 rounded-[20px] bg-[#f2f4f7] p-6 md:flex-row md:items-center md:p-10">
          <div className="w-full md:w-1/2">
            <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-[#d5e3ff] px-3 py-1 text-xs font-bold text-[#001b3c]">
              <ShieldCheck className="h-4 w-4" />
              Heritage Guarantee
            </div>

            <h2 className="mb-4 text-2xl font-bold text-[#00366c] md:text-[32px] md:leading-10">
              Secured by Intelligence
            </h2>

            <p className="mb-6 text-base leading-6 text-[#424751]">
              Every listing undergoes our proprietary 48-point verification
              process. We ensure your assets are presented with the prestige
              they deserve, reaching only verified, high-intent prospects.
            </p>

            <ul className="space-y-3">
              {[
                "Professional photography & VR staging included",
                "Automated legal & compliance review",
                "Priority support from dedicated Asset Managers",
              ].map((item) => (
                <li key={item} className="flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-[#00366c]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="w-full md:w-1/2">
            <div className="relative aspect-video overflow-hidden rounded-[20px] bg-gradient-to-br from-[#00366c] via-[#0b4d91] to-[#303643] shadow-xl">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_30%,rgba(255,198,65,0.35),transparent_35%)]" />

              <div className="absolute inset-0 flex items-end bg-gradient-to-t from-[#00366c]/80 to-transparent p-6 text-white">
                <div>
                  <div className="text-xl font-bold">
                    $4.2B+ Transacted
                  </div>

                  <div className="text-sm opacity-90">
                    Through our heritage network.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {selected && (
          <div className="fixed inset-x-4 bottom-24 z-30 mx-auto flex max-w-md items-center justify-between gap-4 rounded-xl border border-[#c2c6d2] bg-white p-4 shadow-xl md:bottom-6">
            <div>
              <p className="text-xs text-[#424751]">
                Selected listing path
              </p>

              <p className="font-semibold text-[#00366c]">
                {selected}
              </p>
            </div>

            <button
              type="button"
              onClick={handleContinue}
              className="rounded-lg bg-[#00366c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0b4d91]"
            >
              Continue
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
