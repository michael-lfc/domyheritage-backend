import SecurityStatusCard from "./SecurityStatusCard";

import type { SecurityStatusItem } from "../types";

type Props = {
  items: SecurityStatusItem[];
  onSelect?: (item: SecurityStatusItem) => void;
};

export default function SecurityStatusGrid({
  items,
  onSelect,
}: Props) {
  return (
    <section className="space-y-unit-md">
      <div>
        <h2 className="text-base font-bold text-primary">
          Security Status
        </h2>

        <p className="mt-1 text-xs text-on-surface-variant">
          Review your account protection and security health.
        </p>
      </div>

      <div
        className="
          grid grid-cols-1 gap-unit-md
          lg:grid-cols-2
        "
      >
        {items.map((item) => (
          <SecurityStatusCard
            key={item.id}
            item={item}
            onClick={onSelect}
          />
        ))}
      </div>
    </section>
  );
}
