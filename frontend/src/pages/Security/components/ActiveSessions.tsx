import SessionCard from "./SessionCard";

import type { Session } from "../types";

type Props = {
  sessions: Session[];
  onSelect?: (session: Session) => void;
};

export default function ActiveSessions({
  sessions,
  onSelect,
}: Props) {
  const activeCount = sessions.filter(
    (session) => session.status !== "Expired",
  ).length;

  return (
    <section className="space-y-unit-md">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-base font-bold text-primary">
            Active Sessions
          </h2>

          <p className="mt-1 text-xs text-on-surface-variant">
            Review devices that currently have access to your
            account and end any unfamiliar sessions.
          </p>
        </div>

        <span className="hidden rounded-full bg-primary/10 px-3 py-1 text-[10px] font-medium text-primary sm:inline-flex">
          {activeCount} Active
        </span>
      </div>

      <div className="space-y-unit-sm">
        {sessions.map((session) => (
          <SessionCard
            key={session.id}
            session={session}
            onClick={onSelect}
          />
        ))}
      </div>
    </section>
  );
}
