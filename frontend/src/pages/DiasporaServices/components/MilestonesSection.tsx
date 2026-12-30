import React from "react";
import { milestones } from "../data/milestones";
import MilestoneCard from "./MilestoneCard";

const MilestonesSection: React.FC = () => {
  return (
    <section className="rounded-[20px] border border-[#c2c6d2] bg-white p-6 shadow-sm">
      <div className="mb-8 flex items-center gap-3">
        <div className="rounded-xl bg-[#ffdfa0] p-3">
          <span className="material-symbols-outlined text-[#795900]">
            update
          </span>
        </div>

        <h2 className="text-2xl font-bold text-[#00366c]">
          Recent Construction Milestones
        </h2>
      </div>

      <div className="flex flex-col gap-8 md:flex-row md:gap-6">
        {milestones.map((milestone) => (
          <MilestoneCard
            key={`${milestone.date}-${milestone.title}`}
            milestone={milestone}
          />
        ))}
      </div>
    </section>
  );
};

export default MilestonesSection;
