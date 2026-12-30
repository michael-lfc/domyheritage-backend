import {
  Camera,
  Edit3,
  MapPin,
} from "lucide-react";

const propertyImage =
  "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=85";

export default function ListingPreview() {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_10px_20px_rgba(11,77,145,0.05)]">
      <div className="grid grid-cols-1 md:grid-cols-2">
        <div className="relative min-h-[300px]">
          <img
            src={propertyImage}
            alt="The Heritage Heights"
            className="absolute inset-0 h-full w-full object-cover"
          />

          <div className="absolute left-4 top-4 rounded-full bg-[#00366c] px-4 py-1.5 text-xs font-bold text-white">
            FOR SALE
          </div>

          <div className="absolute bottom-4 left-4 flex items-center gap-1.5 rounded-lg bg-black/55 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm">
            <Camera size={14} />
            12 Photos
          </div>
        </div>

        <div className="flex flex-col justify-between p-6">
          <div>
            <div className="mb-2 flex items-start justify-between gap-4">
              <h2 className="text-2xl font-bold tracking-tight text-[#00366c]">
                The Heritage Heights
              </h2>

              <button
                type="button"
                aria-label="Edit listing"
                className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-[#00366c]"
              >
                <Edit3 size={18} />
              </button>
            </div>

            <div className="mb-5 flex items-center gap-1.5 text-sm text-slate-500">
              <MapPin size={16} />
              <span>Lekki Phase 1, Lagos, Nigeria</span>
            </div>

            <div className="mb-5 grid grid-cols-3 border-y border-slate-200 py-4">
              <div className="text-center">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Bedrooms
                </p>
                <p className="mt-1 text-xl font-bold text-[#00366c]">4</p>
              </div>

              <div className="border-x border-slate-200 text-center">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Bathrooms
                </p>
                <p className="mt-1 text-xl font-bold text-[#00366c]">4.5</p>
              </div>

              <div className="text-center">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Sq Ft
                </p>
                <p className="mt-1 text-xl font-bold text-[#00366c]">3,200</p>
              </div>
            </div>

            <p className="line-clamp-3 text-sm leading-6 text-slate-500">
              Experience luxury living at its finest. This architectural
              masterpiece features premium finishes, a private rooftop
              terrace, and state-of-the-art security systems integrated with
              Heritage Smart Hub.
            </p>
          </div>

          <div className="mt-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Listing Price
              </p>
              <p className="mt-1 text-2xl font-bold text-[#00366c]">
                ₦450,000,000
              </p>
            </div>

            <span className="rounded-full bg-[#fff0b8] px-3 py-1 text-xs font-bold text-[#715300]">
              InvestmentOpportunities Grade
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
