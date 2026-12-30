import {
  ShieldCheck,
  Lock,
  ScanFace,
  ChevronRight,
} from "lucide-react";
import useSecurityGlow from "../hooks/useSecurityGlow";

type Props = {
  securityScore: number;
  activeProtections: number;
  onSecurityCheck?: () => void;
  checking?: boolean;
};

export default function SecurityHero({
  securityScore,
  activeProtections,
  onSecurityCheck,
  checking = false,
}: Props) {
  const glowRef = useSecurityGlow();

  return (
    <section
      ref={glowRef}
      className="relative overflow-hidden rounded-[28px] bg-primary-container p-unit-lg shadow-xl"
      style={
        {
          background:
            "radial-gradient(circle at var(--x,50%) var(--y,50%), rgba(255,255,255,.18), transparent 45%), var(--tw-gradient)",
        } as React.CSSProperties
      }
    >
      <div className="absolute inset-0 bg-gradient-to-br from-primary-container via-primary to-[#002e5f]" />
      <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
      <div className="absolute -bottom-24 -left-20 h-72 w-72 rounded-full bg-secondary-container/20 blur-3xl" />

      <div className="relative z-10 flex flex-col gap-unit-lg lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-unit-md">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 backdrop-blur">
            <ShieldCheck className="h-5 w-5 text-secondary-container" />

            <span className="text-[11px] font-semibold text-white">
              Enterprise Security
            </span>
          </div>

          <div className="space-y-2">
            <h1 className="text-sm font-bold text-white">
              Security Center
            </h1>

            <p className="max-w-xl text-xs text-white/80">
              Protect your investments, wallet, identity and
              property ownership with enterprise-grade security.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="rounded-2xl border border-white/10 bg-white/10 px-5 py-4 backdrop-blur">
              <p className="text-[10px] uppercase tracking-wide text-white/70">
                Security Score
              </p>

              <h2 className="mt-1 text-sm font-extrabold text-white">
                {securityScore}%
              </h2>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/10 px-5 py-4 backdrop-blur">
              <p className="text-[10px] uppercase tracking-wide text-white/70">
                Active Protection
              </p>

              <h2 className="mt-1 text-sm font-extrabold text-secondary-container">
                {activeProtections}
              </h2>
            </div>
          </div>
        </div>

        <div className="flex w-full max-w-md flex-col gap-4">
          <div className="rounded-3xl border border-white/10 bg-white/10 p-5 backdrop-blur">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary-container text-on-secondary-container">
                <Lock className="h-7 w-7" />
              </div>

              <div>
                <h3 className="text-sm font-semibold text-white">
                  Your Account is Protected
                </h3>

                <p className="text-sm text-white/70">
                  Multi-layer protection is currently active.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onSecurityCheck}
              disabled={checking}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-secondary-container px-5 py-3 text-sm font-semibold text-on-secondary-container transition hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:scale-100"
            >
              <ScanFace
                className={`h-5 w-5 ${
                  checking ? "animate-spin" : ""
                }`}
              />

              <span>
                {checking
                  ? "Checking Security..."
                  : "Run Security Check"}
              </span>

              {!checking && (
                <ChevronRight className="h-5 w-5" />
              )}
            </button>

            {checking && (
              <div className="mt-3 flex items-center justify-center gap-2 text-[10px] text-white/70">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-secondary-container" />
                Refreshing your security status...
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
