// src/components/auth/AuthHeader.tsx

import { HelpCircle } from "lucide-react";
import { Link } from "react-router-dom";

interface AuthHeaderProps {
  title?: string;
}

const AuthHeader = ({
  title = "DomyHeritage",
}: AuthHeaderProps) => {
  return (
    <header className="fixed left-0 top-0 z-50 flex w-full items-center justify-between border-b border-outline-variant bg-surface/80 px-5 py-4 backdrop-blur-md md:px-12">
      <Link
        to="/"
        className="text-2xl font-bold tracking-tight text-primary transition-opacity hover:opacity-80"
      >
        {title}
      </Link>

      <Link
        to="/help"
        className="flex items-center gap-2 text-primary transition-opacity hover:opacity-80"
      >
        <HelpCircle size={20} />

        <span className="hidden font-medium sm:inline">
          Support
        </span>
      </Link>
    </header>
  );
};

export default AuthHeader;
