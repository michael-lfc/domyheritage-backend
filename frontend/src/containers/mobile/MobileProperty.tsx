import type { ReactNode } from "react";

interface MobilePropertyProps {
  children: ReactNode;
}

const MobileProperty = ({
  children,
}: MobilePropertyProps) => {
  return (
    <div className="min-h-screen bg-gray-50">
      {children}
    </div>
  );
};

export default MobileProperty;
