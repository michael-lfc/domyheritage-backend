// src/components/auth/AuthCard.tsx

import type { ReactNode } from "react";

interface AuthCardProps {
  children: ReactNode;
  className?: string;
}

const AuthCard = ({
  children,
  className = "",
}: AuthCardProps) => {
  return (
    <div
      className={`
        w-full
        max-w-5xl
        overflow-hidden
        rounded-[20px]
        border
        border-outline-variant
        bg-surface-container-lowest
        shadow-xl
        ${className}
      `}
    >
      <div className="grid min-h-[680px] grid-cols-1 md:grid-cols-2">
        {children}
      </div>
    </div>
  );
};

export default AuthCard;
