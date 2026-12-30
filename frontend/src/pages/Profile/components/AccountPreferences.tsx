import {
  Bell,
  Globe,
  LogOut,
  User,
} from "lucide-react";

import PreferenceItem from "./PreferenceItem";

export default function AccountPreferences() {
  return (
    <section className="rounded-[20px] border border-outline-variant bg-white/80 p-4 shadow-sm backdrop-blur-md">

      <h3 className="mb-4 px-2 text-xs font-semibold uppercase tracking-[0.2em] text-outline">
        Account Preferences
      </h3>

      <div className="space-y-1">

        <PreferenceItem
          icon={<User size={20} />}
          title="Personal Information"
        />

        <PreferenceItem
          icon={<Bell size={20} />}
          title="Notifications"
        />

        <PreferenceItem
          icon={<Globe size={20} />}
          title="Region & Currency"
        />

        <PreferenceItem
          icon={<LogOut size={20} />}
          title="Terminate Session"
          danger
          showChevron={false}
        />

      </div>

    </section>
  );
}
