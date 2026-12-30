import { ChevronRight } from "lucide-react";

interface PreferenceItemProps {
  icon: React.ReactNode;
  title: string;
  danger?: boolean;
  showChevron?: boolean;
}

export default function PreferenceItem({
  icon,
  title,
  danger = false,
  showChevron = true,
}: PreferenceItemProps) {
  return (
    <div
      className={`flex cursor-pointer items-center justify-between rounded-lg p-3 transition-colors duration-300 ${
        danger
          ? "text-error hover:bg-error/10"
          : "hover:bg-surface-container"
      }`}
    >
      <div className="flex items-center gap-4">
        <span
          className={
            danger
              ? "text-error"
              : "text-primary"
          }
        >
          {icon}
        </span>

        <span
          className={`font-medium ${
            danger
              ? "text-error"
              : "text-primary"
          }`}
        >
          {title}
        </span>
      </div>

      {showChevron && !danger && (
        <ChevronRight
          size={20}
          className="text-outline"
        />
      )}
    </div>
  );
}
