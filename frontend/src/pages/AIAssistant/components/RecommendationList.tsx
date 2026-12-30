import RecommendationCard from "./RecommendationCard";
import { recommendations } from "../data/recommendations";

const RecommendationList = () => {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400">
          Recommended For You
        </h2>

        <button className="text-sm font-medium text-blue-600 hover:underline">
          View All
        </button>
      </div>

      <div className="space-y-5">
        {recommendations.map((property) => (
          <RecommendationCard
            key={property.id}
            property={property}
          />
        ))}
      </div>
    </div>
  );
};

export default RecommendationList;
