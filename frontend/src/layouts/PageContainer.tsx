import type { ReactNode } from "react";

interface PageContainerProps {
  children: ReactNode;
}

const PageContainer = ({
  children,
}: PageContainerProps) => {
  return (
    <main className="min-h-screen w-full bg-gray-50 text-gray-900">
      {children}
    </main>
  );
};

export default PageContainer;
