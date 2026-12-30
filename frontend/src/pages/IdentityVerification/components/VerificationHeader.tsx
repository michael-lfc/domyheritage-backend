import { useNavigate } from "react-router-dom";

export default function VerificationHeader() {
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#c2c6d2] bg-[#f7f9fc]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-5 sm:px-8 lg:px-12">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#00366c] transition hover:bg-[#d5e3ff] active:scale-95"
          >
            <span className="material-symbols-outlined">arrow_back</span>
          </button>

          <h1 className="truncate text-xl font-bold text-[#00366c] sm:text-2xl">
            Identity Verification
          </h1>
        </div>

        <button
          type="button"
          aria-label="Get help with verification"
          className="flex h-10 w-10 items-center justify-center rounded-full text-[#424751] transition hover:bg-[#eceef1]"
        >
          <span className="material-symbols-outlined">help_outline</span>
        </button>
      </div>
    </header>
  );
}
