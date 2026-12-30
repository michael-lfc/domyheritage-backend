import type { ReactNode } from "react";

interface ResponsiveLayoutProps {
  mobile: ReactNode;
  desktop: ReactNode;
}

const ResponsiveLayout = ({
  mobile,
  desktop,
}: ResponsiveLayoutProps) => {
  return (
    <>
      <div className="block lg:hidden">
        {mobile}
      </div>

      <div className="hidden lg:block">
        {desktop}
      </div>
    </>
  );
};

export default ResponsiveLayout;
