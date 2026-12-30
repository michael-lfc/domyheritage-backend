import EmergencyActionCard from "./EmergencyActionCard";

import type { EmergencyAction } from "../types";

type Props = {
  actions: EmergencyAction[];
  onSelect?: (action: EmergencyAction) => void;
};

export default function EmergencyActions({
  actions,
  onSelect,
}: Props) {
  const criticalCount = actions.filter(
    (action) => action.destructive,
  ).length;

  return (
    <section className="space-y-unit-md">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-base font-bold text-primary">
            Emergency Actions
          </h2>

          <p className="mt-1 text-xs text-on-surface-variant">
            Immediately secure your account by revoking access,
            signing out devices, or locking your account if you
            suspect suspicious activity.
          </p>
        </div>

        <span className="hidden rounded-full bg-error-container px-3 py-1 text-[10px] font-medium text-on-error-container sm:inline-flex">
          {criticalCount} Critical
        </span>
      </div>

      <div className="space-y-unit-sm">
        {actions.map((action) => (
          <EmergencyActionCard
            key={action.id}
            action={action}
            onClick={onSelect}
          />
        ))}
      </div>
    </section>
  );
}
