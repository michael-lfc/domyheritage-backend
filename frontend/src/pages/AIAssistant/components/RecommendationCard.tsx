import type { Recommendation } from "../types";
import { MapPin, ArrowUpRight } from "lucide-react";

interface RecommendationCardProps {
  property: Recommendation;
}

const RecommendationCard = ({
  property,
}: RecommendationCardProps) => {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 backdrop-blur-xl transition-all hover:-translate-y-1 hover:shadow-xl">
      <img
        src={property.image}
        alt={property.title}
        className="h-52 w-full object-cover"
      />

      <div className="space-y-4 p-5">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              {property.title}
            </h3>

            <div className="mt-1 flex items-center gap-1 text-sm text-slate-500 dark:text-slate-400">
              <MapPin className="h-4 w-4" />
              {property.location}
            </div>
          </div>

          <span className="font-bold text-blue-600">
            {property.price}
          </span>
        </div>

        <div className="text-sm text-slate-600 dark:text-slate-300">
          Net ROI <span className="font-semibold">{property.roi}</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {property.badges.map((badge) => (
            <span
              key={badge}
              className="rounded-full bg-blue-50 dark:bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-600 dark:text-blue-300"
            >
              {badge}
            </span>
          ))}
        </div>

        <button className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 font-medium text-white transition hover:bg-blue-700">
          View Property

          <ArrowUpRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default RecommendationCard;
