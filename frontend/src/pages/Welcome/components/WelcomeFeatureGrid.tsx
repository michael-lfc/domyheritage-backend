import { Link } from "react-router-dom";
import { welcomeFeatures } from "../data/welcomeData";

export default function WelcomeFeatureGrid() {
  return (
    <section className="bg-[#f2f4f7] px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
      <div className="mx-auto max-w-[1280px]">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#795900]">
            The DomyHeritage ecosystem
          </p>

          <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#00366c] sm:text-4xl">
            Everything you need to move with your property journey.
          </h2>

          <p className="mt-4 text-base leading-7 text-[#424751]">
            From discovering a property to managing your assets, DomyHeritage
            brings the essential parts of your real estate journey together.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {welcomeFeatures.map((feature) => (
            <Link
              key={feature.title}
              to={feature.href}
              className="group rounded-2xl border border-[#c2c6d2] bg-white p-6 transition-all duration-200 hover:-translate-y-1 hover:border-[#00366c]/30 hover:shadow-lg"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#e6e8eb] transition-colors group-hover:bg-[#00366c]">
                <span className="material-symbols-outlined text-[24px] text-[#00366c] transition-colors group-hover:text-white">
                  {feature.icon}
                </span>
              </div>

              <h3 className="mt-6 text-lg font-bold text-[#00366c]">
                {feature.title}
              </h3>

              <p className="mt-3 text-sm leading-6 text-[#424751]">
                {feature.description}
              </p>

              <div className="mt-5 flex items-center gap-1 text-sm font-bold text-[#00366c]">
                Learn more

                <span className="material-symbols-outlined text-[18px] transition-transform group-hover:translate-x-1">
                  arrow_forward
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
