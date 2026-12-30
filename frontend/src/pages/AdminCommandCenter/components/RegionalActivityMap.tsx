import { Activity } from "lucide-react";
import type { CityActivity } from "../types";

export default function RegionalActivityMap({
  activities,
}: {
  activities: CityActivity[];
}) {
  const displayedActivities = activities.slice(0, 3);

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(11,77,145,0.04)]">
      <div className="flex flex-col gap-4 border-b border-slate-200 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#00366c]">
            Regional Activity Map
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Transaction activity derived from current administrator
            transaction data.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {displayedActivities.length > 0 ? (
            displayedActivities.map((activity) => (
              <span
                key={`${activity.city}-${activity.state ?? ""}`}
                className="rounded-full border border-[#0b4d91]/15 bg-[#0b4d91]/5 px-3 py-1 text-xs font-semibold text-[#0b4d91]"
              >
                {activity.city}
              </span>
            ))
          ) : (
            <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-500">
              No transaction regions
            </span>
          )}
        </div>
      </div>

      <div className="relative h-[360px] overflow-hidden bg-[#f7f9fc] sm:h-[400px]">
        <div
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              "linear-gradient(#e2e8f0 1px, transparent 1px), linear-gradient(90deg, #e2e8f0 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />

        <div className="absolute inset-0">
          <svg
            viewBox="0 0 900 500"
            className="h-full w-full opacity-35"
            aria-hidden="true"
          >
            <path
              d="M95 190 C145 130 205 145 255 175 C305 205 350 160 405 180 C460 200 470 240 530 215 C590 190 650 160 710 195 C770 230 815 245 850 215"
              fill="none"
              stroke="#94a3b8"
              strokeWidth="2"
              strokeDasharray="6 8"
            />
            <path
              d="M155 290 C210 245 260 270 310 300 C360 330 410 310 455 335 C500 360 545 330 600 300 C655 270 720 300 785 325"
              fill="none"
              stroke="#cbd5e1"
              strokeWidth="2"
            />
            <ellipse
              cx="475"
              cy="250"
              rx="345"
              ry="145"
              fill="none"
              stroke="#d7dee8"
              strokeWidth="1"
            />
          </svg>
        </div>

        {displayedActivities.length === 0 ? (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
            <div>
              <Activity className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-slate-500">
                No regional transaction data available.
              </p>
            </div>
          </div>
        ) : (
          displayedActivities.map((activity, index) => {
            const positions = [
              {
                left: "22%",
                top: "32%",
                outer: "h-12 w-12",
                inner: "h-10 w-10",
                dot: "h-3 w-3",
              },
              {
                left: "48%",
                top: "25%",
                outer: "h-14 w-14",
                inner: "h-11 w-11",
                dot: "h-3.5 w-3.5",
              },
              {
                left: "66%",
                top: "43%",
                outer: "h-20 w-20",
                inner: "h-14 w-14",
                dot: "h-4 w-4",
              },
            ];

            const position = positions[index];

            return (
              <div
                key={`${activity.city}-${activity.state ?? ""}`}
                className="absolute"
                style={{
                  left: position.left,
                  top: position.top,
                }}
              >
                <div className="group relative flex flex-col items-center">
                  <div
                    className={`absolute ${position.outer} animate-ping rounded-full ${
                      index === 0
                        ? "bg-[#0b4d91]/20"
                        : "bg-[#d4a017]/20"
                    }`}
                  />

                  <div
                    className={`relative flex ${position.inner} items-center justify-center rounded-full ${
                      index === 0
                        ? "bg-[#0b4d91]/15"
                        : "bg-[#f6be39]/25"
                    }`}
                  >
                    <div
                      className={`${position.dot} rounded-full ${
                        index === 0
                          ? "bg-[#0b4d91] shadow-[0_0_14px_rgba(11,77,145,0.6)]"
                          : "bg-[#795900] shadow-[0_0_16px_rgba(121,89,0,0.5)]"
                      }`}
                    />
                  </div>

                  <div className="mt-2 rounded-lg border border-slate-200 bg-white/90 px-3 py-1.5 opacity-0 shadow-sm backdrop-blur transition-opacity group-hover:opacity-100">
                    <p className="text-xs font-bold text-[#00366c]">
                      {activity.city}
                    </p>
                    <p className="whitespace-nowrap text-[11px] text-slate-500">
                      {activity.count} Transaction
                      {activity.count === 1 ? "" : "s"}
                    </p>
                  </div>
                </div>
              </div>
            );
          })
        )}

        <div className="absolute bottom-4 left-4 rounded-lg border border-slate-200 bg-white/90 px-3 py-2 text-xs text-slate-500 shadow-sm backdrop-blur">
          <span className="mr-2 inline-block h-2 w-2 rounded-full bg-[#795900]" />
          Higher transaction activity
        </div>
      </div>
    </section>
  );
}
