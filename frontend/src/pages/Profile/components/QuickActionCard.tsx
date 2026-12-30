import { ArrowRight } from "lucide-react";

interface QuickActionCardProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  accent?: "gold" | "primary";
}

export default function QuickActionCard({
  title,
  description,
  icon,
  accent = "primary",
}: QuickActionCardProps) {
  return (
    <div
      className={`group cursor-pointer rounded-[20px] border bg-white/80 backdrop-blur-md p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${
        accent === "gold"
          ? "border-l-4 border-l-[#D4A017] border-outline-variant"
          : "border-l-4 border-l-primary border-outline-variant"
      }`}
    >
      <div className="mb-5 flex items-start justify-between">

        <div
          className={`flex h-14 w-14 items-center justify-center rounded-xl ${
            accent === "gold"
              ? "bg-[#D4A017]/10 text-[#D4A017]"
              : "bg-primary/10 text-primary"
          }`}
        >
          {icon}
        </div>

        <ArrowRight
          size={20}
          className="text-outline transition-transform duration-300 group-hover:translate-x-1"
        />

      </div>

      <h3 className="mb-2 text-xl font-semibold text-primary">
        {title}
      </h3>

      <p className="leading-7 text-on-surface-variant">
        {description}
      </p>
    </div>
  );
}
