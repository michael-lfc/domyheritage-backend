import { ShieldCheck, TrendingUp } from "lucide-react";

type Props = {
  score: number;
};

export default function SecurityScore({
  score,
}: Props) {
  const circumference = 2 * Math.PI * 54;
  const offset =
    circumference - (score / 100) * circumference;

  return (
    <section className="rounded-[20px] border border-outline-variant bg-surface p-unit-lg shadow-sm">
      <div className="mb-unit-md flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-primary">
            Security Score
          </h2>

          <p className="mt-1 text-xs text-on-surface-variant">
            Overall protection status of your account.
          </p>
        </div>

        <div className="rounded-full bg-primary/10 p-3 text-primary">
          <ShieldCheck className="h-6 w-6" />
        </div>
      </div>

      <div className="flex flex-col items-center gap-unit-md lg:flex-row lg:justify-between">
        <div className="relative flex h-40 w-40 items-center justify-center">
          <svg
            className="-rotate-90"
            width="160"
            height="160"
          >
            <circle
              cx="80"
              cy="80"
              r="54"
              fill="none"
              stroke="currentColor"
              strokeWidth="12"
              className="text-surface-container-highest"
            />

            <circle
              cx="80"
              cy="80"
              r="54"
              fill="none"
              stroke="currentColor"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              className="text-primary transition-all duration-700"
            />
          </svg>

          <div className="absolute text-center">
            <p className="text-sm font-extrabold text-primary">
              {score}%
            </p>

            <p className="text-[10px] text-on-surface-variant">
              Protected
            </p>
          </div>
        </div>

        <div className="flex-1 space-y-4">
          <div className="rounded-xl bg-primary/5 p-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />

              <span className="font-semibold text-primary">
                Excellent Security
              </span>
            </div>

            <p className="mt-2 text-sm text-on-surface-variant">
              Your account is protected with multiple
              security layers. Continue monitoring your
              devices and authentication settings.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <div className="mb-1 flex justify-between text-sm">
                <span className="text-on-surface">
                  Account Protection
                </span>

                <span className="font-semibold text-primary">
                  {score}%
                </span>
              </div>

              <div className="h-2 rounded-full bg-surface-container-highest">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${score}%` }}
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-sm">
                <span className="text-on-surface">
                  Identity Verification
                </span>

                <span className="font-semibold text-primary">
                  100%
                </span>
              </div>

              <div className="h-2 rounded-full bg-surface-container-highest">
                <div
                  className="h-full w-full rounded-full bg-primary"
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-sm">
                <span className="text-on-surface">
                  Device Security
                </span>

                <span className="font-semibold text-primary">
                  94%
                </span>
              </div>

              <div className="h-2 rounded-full bg-surface-container-highest">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: "94%" }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
