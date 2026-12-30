import { Link } from "react-router-dom";

interface RecommendationCardProps {
  name: string;
  location: string;
  price: number;
  rating: number;
  image: string;
}

const RecommendationCard = ({
  name,
  location,
  price,
  rating,
  image,
}: RecommendationCardProps) => {
  return (
    <Link
      to="/book-stay"
      className="group flex gap-4 rounded-2xl border border-[#c2c6d2] bg-white p-4 transition-colors hover:border-[#00366c]"
    >
      <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl">
        <img
          src={image}
          alt={name}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
        />
      </div>

      <div className="min-w-0">
        <h3 className="truncate font-bold text-[#00366c]">{name}</h3>

        <p className="mt-1 text-xs text-[#424751]">
          {location} • ${price.toLocaleString()}/night
        </p>

        <div className="mt-2 flex items-center gap-1 text-[#795900]">
          <span
            className="material-symbols-outlined text-sm"
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            star
          </span>

          <span className="text-xs font-bold">{rating}</span>
        </div>
      </div>
    </Link>
  );
};

export default RecommendationCard;
