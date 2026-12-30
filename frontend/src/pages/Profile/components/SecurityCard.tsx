import {
  Lock,
  ShieldCheck,
  Fingerprint,
  KeyRound,
} from "lucide-react";

export default function SecurityCard() {
  return (
    <section className="relative overflow-hidden rounded-[20px] bg-gradient-to-br from-primary to-[#0b4d91] p-6 text-white shadow-xl">

      {/* Decorative Glow */}
      <div className="absolute -right-16 -bottom-16 h-48 w-48 rounded-full bg-white/10 blur-2xl" />

      {/* Decorative Shield */}
      <ShieldCheck
        size={140}
        className="absolute -right-8 -bottom-8 text-white/10"
      />

      <div className="relative z-10">

        {/* Header */}
        <div className="mb-6 flex items-center justify-between">

          <h2 className="text-2xl font-semibold">
            Security
          </h2>

          <Lock
            size={28}
            className="text-secondary-container"
          />

        </div>

        {/* Security Items */}
        <div className="space-y-4">

          <div className="flex items-center justify-between border-b border-white/10 pb-3">

            <div className="flex items-center gap-3">

              <Fingerprint
                size={18}
                className="text-white/90"
              />

              <span className="text-primary-fixed">
                2FA Authentication
              </span>

            </div>

            <span className="font-semibold text-secondary-container">
              Enabled
            </span>

          </div>

          <div className="flex items-center justify-between border-b border-white/10 pb-3">

            <div className="flex items-center gap-3">

              <Fingerprint
                size={18}
                className="text-white/90"
              />

              <span className="text-primary-fixed">
                Biometric Access
              </span>

            </div>

            <span className="font-semibold text-secondary-container">
              Enabled
            </span>

          </div>

          <div className="flex items-center justify-between pb-2">

            <div className="flex items-center gap-3">

              <KeyRound
                size={18}
                className="text-white/90"
              />

              <span className="text-primary-fixed">
                Vault PIN
              </span>

            </div>

            <span className="font-semibold text-secondary-container">
              Set
            </span>

          </div>

        </div>

        {/* Button */}
        <button
          className="mt-6 w-full rounded-lg border border-white/20 bg-white/10 py-3 font-semibold backdrop-blur transition-all duration-300 hover:bg-white/20 active:scale-[0.98]"
        >
          Update Security Protocol
        </button>

      </div>

    </section>
  );
}
