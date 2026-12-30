import { Link } from "react-router-dom";

type IconProps = {
  className?: string;
};

const SearchIcon = ({ className = "" }: IconProps) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
  >
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4.5 4.5" />
  </svg>
);

const InvestmentOpportunitiesIcon = ({ className = "" }: IconProps) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
  >
    <path d="M4 19V9" />
    <path d="M10 19V5" />
    <path d="M16 19v-7" />
    <path d="M22 19V3" />
    <path d="M3 19h20" />
  </svg>
);

const GlobeIcon = ({ className = "" }: IconProps) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
  >
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18" />
    <path d="M12 3c2.3 2.5 3.5 5.5 3.5 9S14.3 18.5 12 21" />
    <path d="M12 3c-2.3 2.5-3.5 5.5-3.5 9S9.7 18.5 12 21" />
  </svg>
);

const ShieldIcon = ({ className = "" }: IconProps) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
  >
    <path d="M12 3 20 6v5.5c0 4.7-3.1 8.1-8 9.5-4.9-1.4-8-4.8-8-9.5V6l8-3Z" />
    <path d="m8.5 12 2.2 2.2 4.8-5" />
  </svg>
);

const HomeIcon = ({ className = "" }: IconProps) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
  >
    <path d="m3 10 9-7 9 7" />
    <path d="M5 9v11h14V9" />
    <path d="M9 20v-6h6v6" />
  </svg>
);

const ArrowRightIcon = ({ className = "" }: IconProps) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
  >
    <path d="M5 12h14" />
    <path d="m13 6 6 6-6 6" />
  </svg>
);

const CheckIcon = ({ className = "" }: IconProps) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
  >
    <path d="m5 12 4 4L19 6" />
  </svg>
);

const ecosystem = [
  {
    icon: HomeIcon,
    title: "Property",
    text: "Discover, explore and manage property opportunities through one connected platform.",
  },
  {
    icon: InvestmentOpportunitiesIcon,
    title: "Investment Opportunities",
    text: "Make more informed real-estate decisions with tools designed around your investment journey.",
  },
  {
    icon: GlobeIcon,
    title: "Diaspora Services",
    text: "Stay connected to property ownership and projects even when you live outside your home market.",
  },
  {
    icon: SearchIcon,
    title: "Smart Living",
    text: "Connect property ownership with practical services and a more intelligent living experience.",
  },
];

const principles = [
  "Make property discovery simpler",
  "Make real-estate decisions more transparent",
  "Connect property ownership with useful digital services",
  "Give users one place to manage their property journey",
];

const journey = [
  {
    number: "01",
    title: "Discover",
    text: "Explore properties and opportunities that match what you are looking for.",
  },
  {
    number: "02",
    title: "Decide",
    text: "Use the platform's information and tools to evaluate your next move.",
  },
  {
    number: "03",
    title: "Own & Manage",
    text: "Continue managing your property, investment and connected services from one ecosystem.",
  },
];

export default function About() {
  return (
    <main className="min-h-screen bg-white text-slate-900">
      {/* Hero */}
      <section className="relative overflow-hidden bg-[#00366c]">
        <div className="absolute -right-32 -top-32 h-80 w-80 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-40 left-1/3 h-96 w-96 rounded-full bg-[#D4A017]/20 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
          <div className="grid items-center gap-14 lg:grid-cols-[1.05fr_.95fr]">
            <div className="max-w-2xl">
              <span className="mb-6 inline-flex rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium text-white/90 backdrop-blur">
                About DomyHeritage
              </span>

              <h1 className="text-4xl font-semibold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
                Reimagining the way people{" "}
                <span className="text-[#D4A017]">
                  discover, own and experience
                </span>{" "}
                property.
              </h1>

              <p className="mt-7 max-w-xl text-base leading-8 text-white/75 sm:text-lg">
                DomyHeritage is a connected proptech ecosystem built to bring
                property discovery, investment, ownership and intelligent
                property services together in one experience.
              </p>

              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <Link
                  to="/explore-properties"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-semibold text-[#00366c] transition hover:bg-slate-100"
                >
                  Explore Properties
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>

                <Link
                  to="/invest"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  Explore Investment Opportunities
                </Link>
              </div>
            </div>

            <div className="relative">
              <div className="overflow-hidden rounded-[2rem] border border-white/15 bg-white/10 p-3 shadow-2xl backdrop-blur">
                <div className="relative min-h-[390px] overflow-hidden rounded-[1.5rem] bg-gradient-to-br from-[#0b4d91] via-[#00366c] to-[#001d3d]">
                  <div className="absolute inset-0 opacity-20">
                    <div className="absolute left-10 top-16 h-44 w-44 rounded-full border border-white/60" />
                    <div className="absolute right-10 top-28 h-56 w-56 rounded-full border border-white/40" />
                    <div className="absolute bottom-10 left-1/3 h-40 w-40 rounded-full border border-white/30" />
                  </div>

                  <div className="absolute left-7 right-7 top-7 flex items-center justify-between">
                    <div className="h-2 w-24 rounded-full bg-white/40" />
                    <div className="h-8 w-8 rounded-full bg-white/15" />
                  </div>

                  <div className="absolute inset-x-7 bottom-7">
                    <div className="rounded-2xl border border-white/15 bg-black/10 p-6 backdrop-blur-sm">
                      <p className="text-xs uppercase tracking-[0.2em] text-[#D4A017]">
                        One connected ecosystem
                      </p>

                      <p className="mt-3 text-2xl font-semibold text-white">
                        Property. Investment. Ownership.
                      </p>

                      <div className="mt-5 flex gap-2">
                        <span className="h-1.5 w-16 rounded-full bg-[#D4A017]" />
                        <span className="h-1.5 w-8 rounded-full bg-white/25" />
                        <span className="h-1.5 w-8 rounded-full bg-white/25" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="absolute -bottom-5 -left-5 hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:block">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c]">
                    <ShieldIcon className="h-5 w-5" />
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">Built around</p>
                    <p className="text-sm font-semibold text-slate-900">
                      Trust & transparency
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Mission */}
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-12 lg:py-24">
        <div className="grid gap-12 lg:grid-cols-[.8fr_1.2fr] lg:gap-24">
          <div>
            <span className="text-sm font-semibold uppercase tracking-[0.18em] text-[#D4A017]">
              Our mission
            </span>

            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              Making property ownership feel less complicated.
            </h2>
          </div>

          <div>
            <p className="text-lg leading-8 text-slate-600">
              Property decisions can involve discovery, financing, investment,
              documentation, management and ongoing services. DomyHeritage
              brings these experiences closer together so users can move from
              interest to ownership with greater clarity.
            </p>

            <p className="mt-6 text-base leading-8 text-slate-500">
              Whether you are searching for a home, considering an investment,
              managing an existing property or staying connected from abroad,
              the goal is the same: provide a simpler and more connected
              property experience.
            </p>
          </div>
        </div>
      </section>

      {/* Ecosystem */}
      <section className="bg-[#f7f9fc]">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-12 lg:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-sm font-semibold uppercase tracking-[0.18em] text-[#D4A017]">
              The ecosystem
            </span>

            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              More than a property marketplace
            </h2>

            <p className="mt-5 leading-7 text-slate-600">
              DomyHeritage connects the different parts of the property journey
              instead of treating them as separate experiences.
            </p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {ecosystem.map((item) => {
              const Icon = item.icon;

              return (
                <article
                  key={item.title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 transition hover:-translate-y-1 hover:shadow-lg"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c]">
                    <Icon className="h-6 w-6" />
                  </div>

                  <h3 className="mt-6 text-lg font-semibold text-slate-900">
                    {item.title}
                  </h3>

                  <p className="mt-3 text-sm leading-6 text-slate-500">
                    {item.text}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Why DomyHeritage */}
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-12 lg:py-24">
        <div className="grid items-center gap-14 lg:grid-cols-2">
          <div className="overflow-hidden rounded-[2rem] bg-[#00366c] p-8 sm:p-12">
            <div className="max-w-lg">
              <span className="text-sm font-semibold uppercase tracking-[0.18em] text-[#D4A017]">
                Why DomyHeritage
              </span>

              <h2 className="mt-5 text-3xl font-semibold leading-tight text-white sm:text-4xl">
                Designed around the complete property journey.
              </h2>

              <p className="mt-6 leading-7 text-white/70">
                Instead of building isolated tools, DomyHeritage brings
                complementary property experiences into a single ecosystem.
              </p>

              <div className="mt-9 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                  <HomeIcon className="h-5 w-5 text-[#D4A017]" />
                  <p className="mt-3 text-sm font-medium text-white">
                    Property discovery
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                  <InvestmentOpportunitiesIcon className="h-5 w-5 text-[#D4A017]" />
                  <p className="mt-3 text-sm font-medium text-white">
                    Investment tools
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                  <GlobeIcon className="h-5 w-5 text-[#D4A017]" />
                  <p className="mt-3 text-sm font-medium text-white">
                    Diaspora support
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                  <ShieldIcon className="h-5 w-5 text-[#D4A017]" />
                  <p className="mt-3 text-sm font-medium text-white">
                    Secure experience
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              What we are building toward
            </h2>

            <p className="mt-5 leading-7 text-slate-600">
              The platform is designed around a few simple principles that keep
              the user at the centre of every property interaction.
            </p>

            <div className="mt-8 space-y-5">
              {principles.map((principle) => (
                <div key={principle} className="flex gap-4">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#00366c] text-white">
                    <CheckIcon className="h-4 w-4" />
                  </div>

                  <p className="leading-7 text-slate-700">{principle}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Journey */}
      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-12 lg:py-24">
          <div className="max-w-2xl">
            <span className="text-sm font-semibold uppercase tracking-[0.18em] text-[#D4A017]">
              The experience
            </span>

            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              From discovery to ownership
            </h2>
          </div>

          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {journey.map((item) => (
              <article
                key={item.number}
                className="relative rounded-2xl border border-slate-200 p-7"
              >
                <span className="text-4xl font-semibold text-[#00366c]/15">
                  {item.number}
                </span>

                <h3 className="mt-5 text-xl font-semibold text-slate-900">
                  {item.title}
                </h3>

                <p className="mt-3 text-sm leading-7 text-slate-500">
                  {item.text}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Trust */}
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-12 lg:py-24">
        <div className="rounded-[2rem] bg-[#f7f9fc] p-8 sm:p-12 lg:flex lg:items-center lg:justify-between lg:gap-12">
          <div className="max-w-2xl">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#00366c] text-white">
              <ShieldIcon className="h-6 w-6" />
            </div>

            <h2 className="mt-6 text-3xl font-semibold tracking-tight text-slate-900">
              Built with trust at the centre
            </h2>

            <p className="mt-4 leading-7 text-slate-600">
              Property is a significant decision. DomyHeritage is designed to
              provide a clear, structured and secure digital environment for
              the experiences connected to that decision.
            </p>
          </div>

          <Link
            to="/security"
            className="mt-8 inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#00366c] px-6 py-3.5 text-sm font-semibold text-[#00366c] transition hover:bg-[#00366c] hover:text-white lg:mt-0"
          >
            Learn about security
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-[#00366c]">
        <div className="mx-auto max-w-4xl px-5 py-20 text-center sm:px-8 lg:py-24">
          <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Ready to explore the DomyHeritage ecosystem?
          </h2>

          <p className="mx-auto mt-5 max-w-2xl leading-7 text-white/70">
            Start by exploring properties or discover the investment
            opportunities available through the platform.
          </p>

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              to="/explore-properties"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-semibold text-[#00366c] transition hover:bg-slate-100"
            >
              Explore Properties
              <ArrowRightIcon className="h-4 w-4" />
            </Link>

            <Link
              to="/invest"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-white/15"
            >
              View Investment Opportunities
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
