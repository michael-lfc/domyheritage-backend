import PrivacySetting from "./PrivacySetting";

import type { PrivacySetting as PrivacySettingType } from "../types";

type Props = {
  settings: PrivacySettingType[];
  onToggle?: (setting: PrivacySettingType) => void;
};

export default function PrivacySettings({
  settings,
  onToggle,
}: Props) {
  const enabledCount = settings.filter(
    (setting) => setting.enabled,
  ).length;

  return (
    <section className="space-y-unit-md">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-base font-bold text-primary">
            Privacy Settings
          </h2>

          <p className="mt-1 text-xs text-on-surface-variant">
            Control how your account, profile, and activity are
            shared across the DomyHeritage platform.
          </p>
        </div>

        <span className="hidden rounded-full bg-primary/10 px-3 py-1 text-[10px] font-medium text-primary sm:inline-flex">
          {enabledCount}/{settings.length} Enabled
        </span>
      </div>

      <div className="space-y-unit-sm">
        {settings.map((setting) => (
          <PrivacySetting
            key={setting.id}
            setting={setting}
            onToggle={onToggle}
          />
        ))}
      </div>
    </section>
  );
}
