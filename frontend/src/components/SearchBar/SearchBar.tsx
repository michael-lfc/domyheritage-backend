import { Search, X } from "lucide-react";
import { useState } from "react";

import Input from "../Input";
import type { SearchBarProps } from "./SearchBar.types";

export default function SearchBar({
  onSearch,
  onClear,
  fullWidth = true,
  placeholder = "Search...",
  className = "",
  ...props
}: SearchBarProps) {
  const [value, setValue] = useState("");

  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const newValue = event.target.value;

    setValue(newValue);

    onSearch?.(newValue);
  };

  const handleClear = () => {
    setValue("");

    onClear?.();
  };

  return (
    <div className={`relative ${fullWidth ? "w-full" : ""}`}>
      <Search
        className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400"
      />

      <Input
        value={value}
        onChange={handleChange}
        placeholder={placeholder}
        className={`pl-10 pr-10 ${className}`}
        {...props}
      />

      {value && (
        <button
          type="button"
          onClick={handleClear}
          className="absolute right-3 top-1/2 -translate-y-1/2"
        >
          <X className="h-5 w-5 text-gray-400 hover:text-gray-700" />
        </button>
      )}
    </div>
  );
}
