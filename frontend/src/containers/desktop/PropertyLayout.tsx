import type { ReactNode } from "react";

interface PropertyLayoutProps {
  children: ReactNode;
}

const PropertyLayout = ({
  children,
}: PropertyLayoutProps) => {
  return (
    <div className="min-h-screen bg-white">
      {children}
    </div>
  );
};

export default PropertyLayout;
