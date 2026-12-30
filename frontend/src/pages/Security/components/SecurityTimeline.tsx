import SecurityEventCard from "./SecurityEventCard";

import type { SecurityEvent } from "../types";

type Props = {
  events: SecurityEvent[];
  onSelect?: (event: SecurityEvent) => void;
};

export default function SecurityTimeline({
  events,
  onSelect,
}: Props) {
  return (
    <section className="space-y-unit-md">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-base font-bold text-primary">
            Security Timeline
          </h2>

          <p className="mt-1 text-xs text-on-surface-variant">
            Review your latest security events, account activity,
            and protection updates.
          </p>
        </div>

        <span className="hidden rounded-full bg-primary/10 px-3 py-1 text-[10px] font-medium text-primary sm:inline-flex">
          {events.length} {events.length === 1 ? "Event" : "Events"}
        </span>
      </div>

      <div className="relative space-y-unit-sm before:absolute before:left-7 before:top-0 before:h-full before:w-px before:bg-outline-variant">
        {events.map((event) => (
          <div
            key={event.id}
            className="relative flex items-start gap-4"
          >
            <div className="relative z-10 mt-5 h-4 w-4 rounded-full border-4 border-surface bg-primary" />

            <div className="min-w-0 flex-1">
              <SecurityEventCard
                event={event}
                onClick={onSelect}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
