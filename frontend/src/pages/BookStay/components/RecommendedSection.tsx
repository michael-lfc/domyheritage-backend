import { Link } from "react-router-dom";
import RecommendationCard from "./RecommendationCard";

const RecommendedSection = () => {
  return (
    <section className="mt-16 md:mt-20">
      <div className="mx-auto max-w-[1280px] px-5 md:px-12">
        <div className="mb-7">
          <h2 className="text-2xl font-bold text-[#00366c] md:text-3xl">
            Recommended for You
          </h2>

          <p className="mt-1 text-sm text-[#424751] md:text-base">
            Handpicked stays based on popular destinations and guest
            preferences.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          <Link
            to="/book-stay"
            className="group relative min-h-[440px] overflow-hidden rounded-[20px] border border-[#c2c6d2] md:col-span-2"
          >
            <img
              src="https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1400&q=85"
              alt="Luxury Tuscan villa"
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-1000 group-hover:scale-105"
            />

            <div className="absolute inset-0 bg-gradient-to-t from-[#00366c] via-[#00366c]/30 to-transparent" />

            <div className="absolute bottom-0 left-0 w-full p-6 text-white md:p-8">
              <span className="inline-flex rounded-full bg-[#ffc641] px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-[#261a00]">
                Featured Stay
              </span>

              <h3 className="mt-3 text-2xl font-bold md:text-3xl">
                The Heritage Tuscan Estate
              </h3>

              <p className="mt-2 max-w-xl text-sm leading-6 text-[#d5e3ff] md:text-base">
                An elegant Italian retreat offering privacy, exceptional
                hospitality and unforgettable countryside views.
              </p>

              <span className="mt-5 inline-flex items-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-bold text-[#00366c]">
                Explore Stay
                <span className="material-symbols-outlined text-lg">
                  arrow_forward
                </span>
              </span>
            </div>
          </Link>

          <div className="flex flex-col gap-4">
            <RecommendationCard
              name="Urban Zen Suite"
              location="Singapore"
              price={450}
              rating={4.9}
              image="https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=600&q=85"
            />

            <RecommendationCard
              name="Azure Shore Villa"
              location="Bali, Indonesia"
              price={620}
              rating={4.7}
              image="https://images.unsplash.com/photo-1539367628448-4bc5c9d171c8?auto=format&fit=crop&w=600&q=85"
            />

            <div className="flex flex-1 flex-col justify-center rounded-2xl bg-[#00366c] p-5 text-center text-white">
              <span className="material-symbols-outlined text-3xl text-[#ffc641]">
                card_membership
              </span>

              <h3 className="mt-2 font-bold">
                Unlock Exclusive Hospitality Perks
              </h3>

              <p className="mt-1 text-xs leading-5 text-[#d5e3ff]">
                Enjoy priority access, concierge assistance and special
                experiences.
              </p>

              <Link
                to="/profile"
                className="mt-4 rounded-lg bg-[#ffc641] px-4 py-2 text-sm font-semibold text-[#261a00] transition-colors hover:bg-[#f6be39]"
              >
                View Membership
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default RecommendedSection;
