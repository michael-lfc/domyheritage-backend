import { Sparkles } from "lucide-react";
import { suggestions } from "../data/suggestions";

interface SuggestionChipsProps {
  onSelect: (value: string) => void;
}

const SuggestionChips = ({
  onSelect,
}: SuggestionChipsProps) => {
  return (
    <div className="flex flex-wrap gap-3">
      {suggestions.map((item, index) => (
        <button
          key={item.id}
          onClick={() => onSelect(item.label)}
          className={`rounded-full px-4 py-2 text-sm font-medium transition-all duration-300 hover:scale-105 ${
            index === 2
              ? "bg-amber-500/10 text-amber-500 border border-amber-500/30"
              : "bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:border-blue-500"
          }`}
        >
          <span className="flex items-center gap-2">
            {index === 2 && (
              <Sparkles className="h-4 w-4" />
            )}
            {item.label}
          </span>
        </button>
      ))}
    </div>
  );
};

export default SuggestionChips;
