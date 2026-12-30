import type { PropertyView } from "../types";

interface ViewToggleProps {
  view: PropertyView;
  onChange: (view: PropertyView) => void;
}

export default function ViewToggle({
  view,
  onChange,
}: ViewToggleProps) {
  return (
    <div className="flex rounded-xl bg-[#e6e8eb] p-1">
      <button
        type="button"
        onClick={() => onChange("grid")}
        className={`flex items-center gap-2 rounded-lg px-6 py-2 text-sm font-semibold transition ${
          view === "grid"
            ? "bg-white text-[#00366c] shadow-sm"
            : "text-[#424751] hover:bg-white/50"
        }`}
      >
        <span className="material-symbols-outlined text-[20px]">
          grid_view
        </span>
        Grid
      </button>

      <button
        type="button"
        onClick={() => onChange("map")}
        className={`flex items-center gap-2 rounded-lg px-6 py-2 text-sm font-semibold transition ${
          view === "map"
            ? "bg-white text-[#00366c] shadow-sm"
            : "text-[#424751] hover:bg-white/50"
        }`}
      >
        <span className="material-symbols-outlined text-[20px]">
          map
        </span>
        Map
      </button>
    </div>
  );
}
