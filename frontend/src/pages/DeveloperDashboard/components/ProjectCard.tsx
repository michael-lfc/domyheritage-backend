import { CheckCircle2, CircleDot } from "lucide-react";
import type { DeveloperProject } from "../data/projects";

interface ProjectCardProps {
  project: DeveloperProject;
  onSelect: (project: DeveloperProject) => void;
}

export default function ProjectCard({
  project,
  onSelect,
}: ProjectCardProps) {
  return (
    <article
      className="group overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
    >
      <button
        type="button"
        onClick={() => onSelect(project)}
        className="block w-full text-left"
        aria-label={`Open ${project.name}`}
      >
        <div className="relative h-48 overflow-hidden">
          <img
            src={project.image}
            alt={`${project.name} development`}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />

          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />

          <span className="absolute left-4 top-4 rounded-full bg-[#00366c] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
            {project.name}
          </span>
        </div>

        <div className="p-6">
          <div className="mb-4 flex items-center justify-between gap-4">
            <p className="text-sm font-medium text-slate-500">
              Current Stage:{" "}
              <span className="font-bold text-[#00366c]">
                {project.stage}
              </span>
            </p>

            <span className="text-sm font-bold text-[#00366c]">
              {project.progress}%
            </span>
          </div>

          <div className="mb-6 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all duration-700 ${
                project.progress >= 90
                  ? "bg-[#795900]"
                  : project.progress >= 70
                    ? "bg-[#ffc641]"
                    : "bg-[#0b4d91]"
              }`}
              style={{ width: `${project.progress}%` }}
            />
          </div>

          <div className="space-y-3">
            {project.milestones.map((milestone) => (
              <div
                key={milestone.label}
                className={`flex items-center justify-between gap-3 text-sm ${
                  milestone.status === "pending"
                    ? "text-slate-400"
                    : "text-slate-600"
                }`}
              >
                <span>{milestone.label}</span>

                {milestone.status === "complete" && (
                  <CheckCircle2
                    size={18}
                    className="shrink-0 text-emerald-600"
                    fill="currentColor"
                    strokeWidth={1.5}
                  />
                )}

                {milestone.status === "active" && (
                  <span className="flex items-center gap-2 text-xs font-medium">
                    <CircleDot
                      size={16}
                      className="shrink-0 text-[#f6be39]"
                    />
                    {milestone.detail}
                  </span>
                )}

                {milestone.status === "pending" && (
                  <span className="text-xs font-medium">
                    {milestone.detail ?? "Pending"}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </button>
    </article>
  );
}
