import LoginActivityCard from "./LoginActivityCard";

import type { LoginActivity } from "../types";

type Props = {
  activities: LoginActivity[];
  onSelect?: (activity: LoginActivity) => void;
};

export default function LoginActivityList({
  activities,
  onSelect,
}: Props) {
  return (
    <section className="space-y-unit-md">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-base font-bold text-primary">
            Recent Login Activity
          </h2>

          <p className="mt-1 text-xs text-on-surface-variant">
            Review recent sign-ins and verify that all activity
            belongs to you.
          </p>
        </div>

        <span className="hidden rounded-full bg-primary/10 px-3 py-1 text-[10px] font-medium text-primary sm:inline-flex">
          {activities.length} {activities.length === 1 ? "Login" : "Logins"}
        </span>
      </div>

      <div className="space-y-unit-sm">
        {activities.map((activity) => (
          <LoginActivityCard
            key={activity.id}
            activity={activity}
            onClick={onSelect}
          />
        ))}
      </div>
    </section>
  );
}
