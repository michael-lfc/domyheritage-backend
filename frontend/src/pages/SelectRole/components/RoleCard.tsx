import type { RoleOption } from "../types";

interface RoleCardProps {
  role: RoleOption;
  selected: boolean;
  onSelect: (role: RoleOption) => void;
}

export default function RoleCard({
  role,
  selected,
  onSelect,
}: RoleCardProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(role)}
      aria-pressed={selected}
      className={[
        "group relative flex h-full w-full flex-col rounded-[20px] p-4 text-left",
        "border bg-white/80 backdrop-blur-md",
        "transition-all duration-300 ease-out",
        "hover:-translate-y-1 hover:shadow-[0_10px_20px_rgba(11,77,145,0.05)]",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00366c] focus-visible:ring-offset-2",
        role.span === "wide" ? "lg:col-span-2" : "",
        selected
          ? "border-[#00366c] bg-white shadow-[0_0_0_2px_#00366c,0_8px_30px_rgba(11,77,145,0.10)]"
          : "border-[#E2E8F0]",
      ].join(" ")}
    >
      <span
        className={[
          "absolute right-4 top-4 flex h-6 w-6 items-center justify-center rounded-full",
          "bg-[#ffc641] text-[#715300]",
          "transition-all duration-200",
          selected
            ? "scale-100 opacity-100"
            : "scale-75 opacity-0",
        ].join(" ")}
        aria-hidden={!selected}
      >
        <span className="material-symbols-outlined text-[16px] font-bold">
          check
        </span>
      </span>

      <span
        className={[
          "mb-6 flex h-12 w-12 items-center justify-center rounded-xl",
          "transition-colors duration-300",
          selected
            ? "bg-[#ffc641] text-[#00366c]"
            : "bg-[#e6e8eb] text-[#00366c]",
        ].join(" ")}
      >
        <span className="material-symbols-outlined">
          {role.icon}
        </span>
      </span>

      <span className="mb-1 text-[18px] font-semibold leading-7 text-[#191c1e]">
        {role.title}
      </span>

      <span className="text-[14px] font-normal leading-5 text-[#424751]">
        {role.description}
      </span>
    </button>
  );
}
