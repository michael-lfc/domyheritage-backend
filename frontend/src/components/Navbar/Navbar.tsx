// src/components/Navbar/Navbar.tsx

import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import Container from "../Container";
import Logo from "../Logo";
import Button from "../Button";

export default function Navbar() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const links = [
    { label: "Marketplace", href: "/#featuredassets" },
    { label: "Investment", href: "/#investmentmodule" },
    { label: "Management", href: "/#aiadvisor" },
    { label: "Security", href: "/#trustsecurity" },
    { label: "About", href: "/#footer" },
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b border-gray-200 bg-white/80 backdrop-blur-md transition-all duration-300">
      <Container className="mx-auto max-w-[1280px] px-5 lg:px-12">
        <div className="flex h-20 items-center justify-between">
          <Logo />

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-8 md:flex">
            {links.map((link) => (
              <Link
                key={link.label}
                to={link.href}
                className="text-sm font-medium text-gray-600 transition-colors hover:text-[#00366c]"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Desktop Actions */}
          <div className="hidden items-center gap-4 md:flex">
            <Link
              to="/login"
              className="rounded-xl px-5 py-2 font-medium text-[#00366c] transition-colors hover:bg-gray-100"
            >
              Login
            </Link>

            <Button
              onClick={() => {
                navigate("/select-role");
                setOpen(false);
              }}
              className="rounded-xl bg-[#00366c] px-6 py-2 hover:shadow-lg"
            >
              Get Started
            </Button>
          </div>

          {/* Mobile Menu Button */}
          <button
            type="button"
            className="rounded-lg p-2 md:hidden"
            onClick={() => setOpen(!open)}
            aria-label="Toggle menu"
          >
            ☰
          </button>
        </div>

        {/* Mobile Menu */}
        {open && (
          <div className="border-t border-gray-200 py-4 md:hidden">
            <div className="flex flex-col gap-3">
              {links.map((link) => (
                <Link
                  key={link.label}
                  to={link.href}
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-2 py-2 text-gray-700 transition-colors hover:bg-gray-100 hover:text-[#00366c]"
                >
                  {link.label}
                </Link>
              ))}

              <Link
                to="/login"
                onClick={() => setOpen(false)}
                className="rounded-lg px-2 py-2 text-gray-700 transition-colors hover:bg-gray-100"
              >
                Login
              </Link>

              <Button
                onClick={() => {
                  navigate("/select-role");
                  setOpen(false);
                }}
                className="w-full rounded-xl bg-[#00366c] px-6 py-2 hover:shadow-lg"
              >
                Get Started
              </Button>
            </div>
          </div>
        )}
      </Container>
    </header>
  );
}
