import TrustedDeviceCard from "./TrustedDeviceCard";

import type { TrustedDevice } from "../types";

type Props = {
  devices: TrustedDevice[];
  onSelect?: (device: TrustedDevice) => void;
};

export default function TrustedDevices({
  devices,
  onSelect,
}: Props) {
  return (
    <section className="space-y-unit-md">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-base font-bold text-primary">
            Trusted Devices
          </h2>

          <p className="mt-1 text-xs text-on-surface-variant">
            Devices that are recognized and allowed to securely
            access your DomyHeritage account.
          </p>
        </div>

        <span className="hidden rounded-full bg-primary/10 px-3 py-1 text-[10px] font-medium text-primary sm:inline-flex">
          {devices.length} {devices.length === 1 ? "Device" : "Devices"}
        </span>
      </div>

      <div className="space-y-unit-sm">
        {devices.map((device) => (
          <TrustedDeviceCard
            key={device.id}
            device={device}
            onClick={onSelect}
          />
        ))}
      </div>
    </section>
  );
}
