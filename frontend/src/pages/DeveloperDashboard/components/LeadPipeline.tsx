import {
  CalendarToday,
  Description,
  Group,
  ArrowForward,
} from "@mui/icons-material";

interface LeadPipelineProps {
  onViewPipeline: () => void;
}

export default function LeadPipeline({
  onViewPipeline,
}: LeadPipelineProps) {
  return (
    <section className="relative flex flex-col justify-between overflow-hidden rounded-[20px] bg-[#00366c] p-5 text-white sm:p-6 md:col-span-4">
      <div className="relative z-10">
        <h3 className="text-2xl font-semibold">Lead Pipeline</h3>
        <p className="mt-1 text-xs font-medium text-[#99c0ff]">
          Conversion Funnel Overview
        </p>

        <div className="mt-7 space-y-6">
          <PipelineRow
            icon={<Group fontSize="small" />}
            label="New Inquiries"
            value="1,240"
          />

          <PipelineRow
            icon={<CalendarToday fontSize="small" />}
            label="Viewing Scheduled"
            value="482"
          />

          <PipelineRow
            icon={<Description fontSize="small" />}
            label="Negotiations"
            value="86"
          />
        </div>
      </div>

      <button
        type="button"
        onClick={onViewPipeline}
        className="relative z-10 mt-8 flex w-full items-center justify-center gap-2 rounded-xl bg-white py-3 text-sm font-bold text-[#00366c] transition-transform hover:scale-[1.02] active:scale-95"
      >
        View Full Pipeline
        <ArrowForward fontSize="small" />
      </button>

      <div className="absolute -bottom-10 -right-10 h-40 w-40 rounded-full bg-[#795900]/30 blur-3xl" />
    </section>
  );
}

interface PipelineRowProps {
  icon: React.ReactNode;
  label: string;
  value: string;
}

function PipelineRow({ icon, label, value }: PipelineRowProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="text-[#ffdfa0]">{icon}</span>
        <span className="text-sm sm:text-base">{label}</span>
      </div>

      <strong className="text-xl sm:text-2xl">{value}</strong>
    </div>
  );
}
