// src/components/auth/AuthBrandPanel.tsx

import {
  BadgeCheck,
  Globe2,
  ShieldCheck,
} from "lucide-react";

interface AuthBrandPanelProps {
  title: string;
  description: string;
}

const AuthBrandPanel = ({
  title,
  description,
}: AuthBrandPanelProps) => {
  return (
    <div className="relative hidden overflow-hidden bg-primary p-12 text-white md:flex md:flex-col md:justify-between">
      {/* Background Image */}
      <div className="absolute inset-0 opacity-20">
        <img
          src="https://images.unsplash.com/photo-1460317442991-0ec209397118?q=80&w=1200&auto=format&fit=crop"
          alt="Luxury real estate"
          className="h-full w-full object-cover"
        />
      </div>

      {/* Content */}
      <div className="relative z-10">
        <h2 className="mb-5 text-5xl font-bold leading-tight">
          {title}
        </h2>

        <p className="max-w-sm text-lg leading-8 text-primary-fixed">
          {description}
        </p>
      </div>

      {/* Features */}
      <div className="relative z-10 space-y-6">
        <div className="flex items-center gap-4">
          <div className="rounded-full bg-white/10 p-3">
            <ShieldCheck size={22} />
          </div>

          <div>
            <p className="font-semibold">
              Bank-Level Security
            </p>

            <p className="text-sm text-primary-fixed">
              256-bit encrypted protection for every
              investment.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="rounded-full bg-white/10 p-3">
            <Globe2 size={22} />
          </div>

          <div>
            <p className="font-semibold">
              Global Property Access
            </p>

            <p className="text-sm text-primary-fixed">
              Invest and manage assets from anywhere
              in the world.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="rounded-full bg-white/10 p-3">
            <BadgeCheck size={22} />
          </div>

          <div>
            <p className="font-semibold">
              Trusted by Investors
            </p>

            <p className="text-sm text-primary-fixed">
              Secure, transparent, and built for the
              diaspora community.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthBrandPanel;
