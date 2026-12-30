import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import RoleCard from "./components/RoleCard";
import { saveSelectedRole } from "../../utils/roleConfig";
import { roles } from "./data/roles";
import type { RoleOption } from "./types";

export default function SelectRole() {
  const navigate = useNavigate();

  const [selectedRole, setSelectedRole] =
    useState<RoleOption | null>(null);

  const handleContinue = () => {
    if (!selectedRole) return;

    // The Buyer experience uses the backend role "user".
    const selectedExperienceRole =
      selectedRole.id.trim().toLowerCase() === "buyer"
        ? "user"
        : selectedRole.id.trim().toLowerCase();

    // Save the role using the shared role configuration utility.
    saveSelectedRole(selectedExperienceRole);

    // Pass the same backend-compatible role to registration.
    navigate(
      `/register?role=${encodeURIComponent(
        selectedExperienceRole,
      )}`,
    );
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e]">
      <header className="sticky top-0 z-50 flex w-full items-center justify-between border-b border-[#c2c6d2]/70 bg-[#f7f9fc]/90 px-5 py-3 backdrop-blur-md sm:px-8 lg:px-12">
        <Link
          to="/"
          className="text-[18px] font-bold tracking-[-0.01em] text-[#00366c]"
        >
          DomyHeritage
        </Link>

        <Link
          to="/help"
          className="text-[14px] font-semibold text-[#424751] transition-colors hover:text-[#00366c]"
        >
          Support
        </Link>
      </header>

      <main className="flex min-h-[calc(100vh-61px)] flex-col px-5 py-10 sm:px-8 lg:px-12 lg:py-16">
        <div className="mx-auto flex w-full max-w-[1024px] flex-1 flex-col justify-center">
          <div className="mb-10 text-center lg:mb-12">
            <h1 className="mb-2 text-[32px] font-bold leading-[40px] tracking-[-0.02em] text-[#191c1e] sm:text-[40px] sm:leading-[48px]">
              Tell us who you are
            </h1>

            <p className="mx-auto max-w-2xl text-[16px] leading-6 text-[#424751] sm:text-[18px] sm:leading-7">
              Select your primary role to customize your
              DomyHeritage experience and access exclusive
              real estate tools.
            </p>
          </div>

          <div className="mb-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {roles.map((role) => (
              <RoleCard
                key={role.id}
                role={role}
                selected={selectedRole?.id === role.id}
                onSelect={setSelectedRole}
              />
            ))}
          </div>

          <div className="flex flex-col items-center">
            <button
              type="button"
              onClick={handleContinue}
              disabled={!selectedRole}
              className={[
                "w-full max-w-sm rounded-xl px-6 py-4",
                "text-[18px] font-semibold leading-7",
                "transition-all duration-300",
                "active:scale-[0.98]",
                !selectedRole
                  ? "cursor-not-allowed bg-[#c2c6d2] text-white opacity-60"
                  : "cursor-pointer border border-[#d4a017] bg-[#00366c] text-white shadow-lg shadow-[#00366c]/10 hover:bg-[#0b4d91]",
              ].join(" ")}
            >
              Continue
            </button>

            <p className="mt-4 text-[14px] font-semibold leading-5 text-[#424751]">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-bold text-[#00366c] hover:underline"
              >
                Log in
              </Link>
            </p>
          </div>
        </div>

        <footer className="pt-10">
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-center text-[12px] font-medium leading-4 text-[#424751]">
            <Link
              to="/privacy"
              className="transition-colors hover:text-[#00366c]"
            >
              Privacy Policy
            </Link>

            <Link
              to="/terms"
              className="transition-colors hover:text-[#00366c]"
            >
              Terms of Service
            </Link>

            <button
              type="button"
              className="transition-colors hover:text-[#00366c]"
            >
              Cookie Settings
            </button>
          </div>

          <p className="mt-2 text-center text-[12px] leading-4 text-[#737782]">
            © {new Date().getFullYear()} DomyHeritage International.
            All rights reserved.
          </p>
        </footer>
      </main>
    </div>
  );
}
