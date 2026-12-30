// src/components/auth/TrustBadges.tsx

import {
  BadgeCheck,
  Shield,
  ShieldCheck,
} from "lucide-react";

const TrustBadges = () => {
  const badges = [
    {
      icon: ShieldCheck,
      label: "SEC REGISTERED",
    },
    {
      icon: BadgeCheck,
      label: "FCA AUTHORIZED",
    },
    {
      icon: Shield,
      label: "GDPR COMPLIANT",
    },
  ];

  return (
    <div className="hidden items-center justify-center gap-10 pt-8 text-xs text-on-surface-variant opacity-60 md:flex">
      {badges.map(({ icon: Icon, label }) => (
        <div
          key={label}
          className="flex items-center gap-2 transition-opacity hover:opacity-100"
        >
          <Icon
            size={18}
            className="text-primary"
          />

          <span className="font-medium tracking-wide">
            {label}
          </span>
        </div>
      ))}
    </div>
  );
};

export default TrustBadges;
