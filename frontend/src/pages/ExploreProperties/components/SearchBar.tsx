import type { ChangeEvent } from "react";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
}

export default function SearchBar({ value, onChange }: SearchBarProps) {
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange(event.target.value);
  };

  return (
    <div className="relative w-full max-w-xl">
      <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-[#737782]">
        search
      </span>

      <input
        type="text"
        value={value}
        onChange={handleChange}
        placeholder="Search locations, properties, or heritage assets..."
        className="h-12 w-full rounded-xl border border-[#c2c6d2] bg-[#f2f4f7] pl-12 pr-4 text-[16px] text-[#191c1e] outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/15"
      />
    </div>
  );
}
