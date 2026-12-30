import { ChevronRight } from "lucide-react";

import type { PrivacySetting } from "../types";

type Props = {
  setting: PrivacySetting;
  onToggle?: (setting: PrivacySetting) => void;
};

export default function PrivacySetting({
  setting,
  onToggle,
}: Props) {
  return (
    <button
      type="button"
      onClick={() => onToggle?.(setting)}
      className="group flex w-full items-center justify-between rounded-[20px] border border-outline-variant bg-surface p-unit-md text-left transition-all duration-300 hover:-translate-y-1 hover:border-primary hover:shadow-lg"
    >
      <div className="min-w-0 flex-1">
        <h3 className="text-label-lg font-semibold text-on-surface">
          {setting.title}
        </h3>

        <p className="mt-2 text-body-sm text-on-surface-variant">
          {setting.description}
        </p>
      </div>

      <div className="ml-4 flex items-center gap-3">
        <div
          className={`relative h-7 w-12 rounded-full transition-colors ${
            setting.enabled
              ? "bg-primary"
              : "bg-outline-variant"
          }`}
        >
          <div
            className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${
              setting.enabled
                ? "translate-x-6"
                : "translate-x-1"
            }`}
          />
        </div>

        <ChevronRight className="h-5 w-5 text-outline transition-colors group-hover:text-primary" />
      </div>
    </button>
  );
}
