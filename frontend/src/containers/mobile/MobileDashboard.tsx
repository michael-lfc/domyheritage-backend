import type { ReactNode } from "react";

interface MobileDashboardProps {
  children: ReactNode;
}

const MobileDashboard = ({
  children,
}: MobileDashboardProps) => {
  return (
    <div className="min-h-screen bg-gray-100">
      {children}
    </div>
  );
};

export default MobileDashboard;
