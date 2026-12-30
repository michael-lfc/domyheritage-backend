import type { ReactNode } from "react";

interface VerificationOptionCardProps {
  icon: string;
  title: string;
  description: string;
  badgeIcon: string;
  actionLabel: string;
  action: ReactNode;
  selected?: boolean;
}

export default function VerificationOptionCard({
  icon,
  title,
  description,
  badgeIcon,
  actionLabel,
  action,
  selected = false,
}: VerificationOptionCardProps) {
  return (
    <article
      className={[
        "flex h-full flex-col overflow-hidden rounded-2xl border bg-white transition-all",
        selected
          ? "border-[#00366c] shadow-md"
          : "border-[#c2c6d2] hover:border-[#00366c] hover:shadow-md",
      ].join(" ")}
    >
      <div className="relative flex h-44 items-center justify-center overflow-hidden bg-[#eceef1] sm:h-48">
        <div className="absolute inset-0 bg-gradient-to-br from-[#d5e3ff] via-[#eceef1] to-white" />

        <div className="relative z-10 flex h-20 w-20 items-center justify-center rounded-2xl border border-[#00366c]/10 bg-white/90 shadow-lg backdrop-blur-sm">
          <span className="material-symbols-outlined text-[48px] text-[#00366c]">
            {icon}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="mb-2 flex items-start justify-between gap-3">
          <h3 className="text-base font-semibold text-[#191c1e]">
            {title}
          </h3>

          <span className="material-symbols-outlined shrink-0 text-[#795900]">
            {badgeIcon}
          </span>
        </div>

        <p className="flex-1 text-sm leading-6 text-[#424751]">
          {description}
        </p>

        <div className="mt-5">
          <div className="mb-2 text-xs font-medium text-[#737782]">
            {actionLabel}
          </div>

          {action}
        </div>
      </div>
    </article>
  );
}
