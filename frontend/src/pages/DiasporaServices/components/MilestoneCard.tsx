import React from "react";
import type { Milestone } from "../types";

interface MilestoneCardProps {
  milestone: Milestone;
}

const MilestoneCard: React.FC<MilestoneCardProps> = ({ milestone }) => {
  return (
    <article className="group flex-1">
      <div className="relative mb-4 h-40 overflow-hidden rounded-2xl border border-[#c2c6d2]">
        <img
          src={milestone.image}
          alt={milestone.title}
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
        />

        <div className="absolute right-3 top-3 rounded-lg bg-white/90 px-2 py-1 shadow-sm backdrop-blur-sm">
          <p className="text-[10px] font-bold text-[#00366c]">
            {milestone.date}
          </p>
        </div>
      </div>

      <h3 className="text-sm font-semibold text-[#00366c] transition-colors group-hover:text-[#795900]">
        {milestone.title}
      </h3>

      <p className="mt-1 line-clamp-2 text-sm leading-6 text-[#424751]">
        {milestone.description}
      </p>
    </article>
  );
};

export default MilestoneCard;
