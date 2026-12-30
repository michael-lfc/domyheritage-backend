import { X } from "lucide-react";

interface ComparisonPropertyHeaderProps {
  property: {
    id: string;
    name: string;
    image?: string;
    grade: string;
  };
  onRemove: (id: string) => void;
}

export default function ComparisonPropertyHeader({
  property,
  onRemove,
}: ComparisonPropertyHeaderProps) {
  return (
    <div className="min-w-0 bg-white p-4 sm:p-5">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#e6e8eb] shadow-sm">
        {property.image ? (
          <img
            src={property.image}
            alt={property.name}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-slate-400">
            No image
          </div>
        )}

        <span className="absolute left-2 top-2 rounded-full bg-[#ffc641] px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-[#261a00]">
          {property.grade}
        </span>

        <button
          type="button"
          onClick={() => onRemove(property.id)}
          aria-label={`Remove ${property.name}`}
          className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition hover:bg-black/70 active:scale-95"
        >
          <X size={14} />
        </button>
      </div>

      <p className="mt-2 truncate text-sm font-semibold text-[#00366c]">
        {property.name}
      </p>
    </div>
  );
}
