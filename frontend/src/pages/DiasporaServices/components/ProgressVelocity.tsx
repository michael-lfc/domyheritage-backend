import React from "react";

interface ProgressVelocityProps {
  phase: string;
  progress: number;
}

const ProgressVelocity: React.FC<ProgressVelocityProps> = ({
  phase,
  progress,
}) => {
  return (
    <div className="col-span-2 flex h-24 items-center gap-4 rounded-2xl border border-[#c2c6d2] px-4">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#ffc641]">
        <span className="material-symbols-outlined text-[#715300]">
          analytics
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <h4 className="text-sm font-semibold text-[#00366c]">
          Progress Velocity
        </h4>

        <div className="mt-2 h-2 max-w-xs overflow-hidden rounded-full bg-[#e6e8eb]">
          <div
            className="h-full rounded-full bg-[#ffc641] transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>

        <p className="mt-1 text-[10px] text-[#424751]">
          {phase}: {progress}% Completed
        </p>
      </div>
    </div>
  );
};

export default ProgressVelocity;
