import React from "react";
import type { Project } from "../types";

interface LiveProjectCardProps {
  project: Project;
}

const LiveProjectCard: React.FC<LiveProjectCardProps> = ({ project }) => {
  return (
    <div className="group relative aspect-video overflow-hidden rounded-2xl border border-[#c2c6d2]">
      <img
        src={project.image}
        alt={`${project.name} construction site`}
        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
      />

      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />

      {project.live && (
        <div className="absolute left-4 top-4 flex items-center gap-1 rounded bg-[#ba1a1a] px-2 py-1 text-[10px] font-bold text-white">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
          LIVE: SITE A-12
        </div>
      )}

      <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between">
        <div>
          <p className="text-sm font-semibold text-white">{project.name}</p>
          <p className="mt-1 text-xs text-white/70">{project.location}</p>
        </div>

        <button
          type="button"
          aria-label={`Watch live footage of ${project.name}`}
          className="text-white transition hover:scale-110"
        >
          <span className="material-symbols-outlined text-4xl">
            play_circle
          </span>
        </button>
      </div>
    </div>
  );
};

export default LiveProjectCard;
