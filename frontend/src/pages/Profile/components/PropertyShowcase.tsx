import { ArrowUpRight } from "lucide-react";

export default function PropertyShowcase() {
  return (
    <section className="group relative h-56 overflow-hidden rounded-[20px] border border-outline-variant shadow-lg">

      {/* Background Image */}
      <div
        className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105"
        style={{
          backgroundImage:
            "url('https://lh3.googleusercontent.com/aida-public/AB6AXuDpQntU7sIaXF1yqPx5Gx8IA9Wa7AxBGcDjqBGFe7j3ELp-f4K6bhAPOlrBnFJUpR5LmpFiN5fr6GBPq9MAriNFXO6-_GlBOKm_XaEQoDELKS4gkqS7eQPoLjsQH-wY3-vUPLijd_huKbgdzigiiCMR_vyhEjvmQmR2cr1SXnjBS5rGU7EQ7NBcRHU5JPjUv3LWtUdqM_h2w5N0hRUpYqqGUdatNYi7gVtLwkO-rKEB5zDagQJQbhWm70XvR7KhTB9VP-IcVHXeAQQ')",
        }}
      />

      {/* Gradient Overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/40 to-transparent" />

      {/* Content */}
      <div className="relative flex h-full flex-col justify-between p-5">

        <div className="flex justify-end">
          <button className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition-all duration-300 hover:bg-white/25 hover:scale-105">
            <ArrowUpRight size={18} />
          </button>
        </div>

        <div>

          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-white/80">
            Latest Acquisition
          </p>

          <h3 className="text-2xl font-bold text-white">
            The Belgravia Suite
          </h3>

          <p className="mt-2 max-w-xs text-sm text-white/90">
            Premium heritage investment with long-term appreciation and
            institutional-grade security.
          </p>

        </div>

      </div>

    </section>
  );
}
