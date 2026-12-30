// src/containers/mobile/MobileAuth.tsx

import type { ReactNode } from "react";

interface MobileAuthProps {
  children: ReactNode;
}

const MobileAuth = ({
  children,
}: MobileAuthProps) => {
  return (
    <div className="min-h-screen bg-background text-on-surface md:hidden">
      {children}
    </div>
  );
};

export default MobileAuth;
