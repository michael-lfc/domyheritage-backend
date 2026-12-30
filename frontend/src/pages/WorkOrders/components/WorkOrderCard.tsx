import type { WorkOrder } from "../types";

interface WorkOrderCardProps {
  order: WorkOrder;
  onDetails: (order: WorkOrder) => void;
  onAssign: (order: WorkOrder) => void;
}

const priorityStyles: Record<WorkOrder["priority"], string> = {
  Urgent: "bg-red-100 text-red-700",
  Scheduled: "bg-amber-100 text-amber-800",
  Routine: "bg-slate-200 text-slate-600",
};

const statusDotStyles: Record<WorkOrder["status"], string> = {
  "Technician En Route": "bg-red-500",
  Scheduled: "bg-amber-500",
  "Pending Assignment": "bg-slate-400",
};

export default function WorkOrderCard({
  order,
  onDetails,
  onAssign,
}: WorkOrderCardProps) {
  return (
    <article className="group overflow-hidden rounded-[20px] border border-slate-300 bg-white shadow-sm transition hover:shadow-md">
      <div className="flex gap-4 p-5">
        <div className="h-28 w-28 shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:h-32 sm:w-32">
          <img
            src={order.image}
            alt={order.title}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <span
              className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${priorityStyles[order.priority]}`}
            >
              {order.priority}
            </span>

            <span className="shrink-0 text-xs text-slate-500">
              #{order.id}
            </span>
          </div>

          <h3 className="truncate text-lg font-bold text-slate-900 sm:text-xl">
            {order.title}
          </h3>

          <p className="line-clamp-2 text-sm text-slate-500">
            {order.description}
          </p>

          <div className="flex items-center gap-2 pt-1">
            <span className="material-symbols-outlined text-[18px] text-[#00366c]">
              {order.icon}
            </span>

            <span
              className={`truncate text-sm font-semibold ${
                order.status === "Pending Assignment"
                  ? "italic text-slate-500"
                  : "text-slate-800"
              }`}
            >
              {order.vendor}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-4">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${statusDotStyles[order.status]} ${
              order.status !== "Scheduled" ? "animate-pulse" : ""
            }`}
          />

          <span
            className={`truncate text-xs font-semibold sm:text-sm ${
              order.status === "Technician En Route"
                ? "text-red-600"
                : "text-slate-700"
            }`}
          >
            {order.status === "Scheduled"
              ? `Scheduled: ${order.schedule}`
              : order.status}
          </span>
        </div>

        {order.status === "Pending Assignment" ? (
          <button
            type="button"
            onClick={() => onAssign(order)}
            className="shrink-0 rounded-lg bg-[#00366c] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#0b4d91] active:scale-95"
          >
            Assign Vendor
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onDetails(order)}
            className="flex shrink-0 items-center gap-1 text-sm font-semibold text-[#00366c] hover:underline"
          >
            Details
            <span className="material-symbols-outlined text-[16px]">
              chevron_right
            </span>
          </button>
        )}
      </div>
    </article>
  );
}
