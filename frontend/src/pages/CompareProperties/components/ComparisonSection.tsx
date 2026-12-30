import type { ReactNode } from "react";

interface ComparisonSectionProps {
  title: string;
  children: ReactNode;
}

export default function ComparisonSection({
  title,
  children,
}: ComparisonSectionProps) {
  return (
    <section>
      <div className="bg-[#f2f4f7] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#424751] sm:px-6">
        {title}
      </div>
      {children}
    </section>
  );
}
