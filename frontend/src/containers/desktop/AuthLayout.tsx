// src/containers/desktop/AuthLayout.tsx

import type { ReactNode } from "react";

interface AuthLayoutProps {
  children: ReactNode;
}

const AuthLayout = ({
  children,
}: AuthLayoutProps) => {
  return (
    <div className="min-h-screen bg-background text-on-surface">
      {children}
    </div>
  );
};

export default AuthLayout;
