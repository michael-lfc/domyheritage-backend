import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const portfolioData = [
  { month: "Jan", value: 42000 },
  { month: "Feb", value: 46500 },
  { month: "Mar", value: 44800 },
  { month: "Apr", value: 53200 },
  { month: "May", value: 57400 },
  { month: "Jun", value: 61800 },
  { month: "Jul", value: 67200 },
  { month: "Aug", value: 72400 },
];

interface TooltipProps {
  active?: boolean;
  payload?: Array<{
    value?: number;
  }>;
  label?: string;
}

function PortfolioTooltip({
  active,
  payload,
  label,
}: TooltipProps) {
  if (!active || !payload?.length) {
    return null;
  }

  const value = payload[0]?.value ?? 0;

  return (
    <div className="rounded-xl border border-[#c2c6d2] bg-white px-4 py-3 shadow-lg">
      <p className="text-xs font-medium text-[#737782]">{label}</p>

      <p className="mt-1 text-sm font-bold text-[#00366c]">
        ${value.toLocaleString()}
      </p>
    </div>
  );
}

export default function DigitalWalletPreview() {
  return (
    <section className="px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
      <div className="mx-auto grid max-w-[1280px] items-center gap-10 lg:grid-cols-2">
        {/* Text */}
        <div>
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-[#e6e8eb]">
            <span className="material-symbols-outlined text-[25px] text-[#00366c]">
              dashboard
            </span>
          </div>

          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#795900]">
            Your digital workspace
          </p>

          <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#00366c] sm:text-4xl">
            Keep your property journey connected.
          </h2>

          <p className="mt-5 max-w-xl text-base leading-7 text-[#424751]">
            Your DomyHeritage workspace gives you a clearer view of your
            properties, investments, transactions, and services without
            scattering your information across different platforms.
          </p>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link
              to="/dashboard"
              className="inline-flex h-12 items-center justify-center rounded-xl bg-[#00366c] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#0b4d91]"
            >
              Go to Dashboard
            </Link>

            <Link
              to="/about"
              className="inline-flex h-12 items-center justify-center rounded-xl border border-[#737782] bg-white px-6 text-sm font-semibold text-[#00366c] transition-colors hover:bg-[#f2f4f7]"
            >
              Learn About DomyHeritage
            </Link>
          </div>
        </div>

        {/* Dashboard visual */}
        <div className="relative">
          <div className="absolute -inset-4 rounded-[28px] bg-[#d5e3ff]/40 blur-2xl" />

          <div className="relative overflow-hidden rounded-2xl border border-[#c2c6d2] bg-white p-5 shadow-xl sm:p-7">
            {/* Card header */}
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-[#737782]">
                  Portfolio overview
                </p>

                <p className="mt-1 text-2xl font-bold text-[#00366c]">
                  Your Assets
                </p>
              </div>

              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#e6e8eb]">
                <span className="material-symbols-outlined text-[21px] text-[#00366c]">
                  account_balance_wallet
                </span>
              </div>
            </div>

            {/* Portfolio summary */}
            <div className="mt-6 flex items-end justify-between">
              <div>
                <p className="text-xs text-[#737782]">Portfolio value</p>

                <p className="mt-1 text-2xl font-bold text-[#00366c]">
                  $72,400
                </p>
              </div>

              <div className="flex items-center gap-1 rounded-full bg-[#e8f5ec] px-2.5 py-1">
                <span className="material-symbols-outlined text-[15px] text-[#27733e]">
                  trending_up
                </span>

                <span className="text-xs font-semibold text-[#27733e]">
                  Portfolio
                </span>
              </div>
            </div>

            {/* Recharts Area Chart */}
            <div className="mt-6 h-[190px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={portfolioData}
                  margin={{
                    top: 10,
                    right: 5,
                    left: -20,
                    bottom: 0,
                  }}
                >
                  <defs>
                    <linearGradient
                      id="portfolioGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#00366c"
                        stopOpacity={0.22}
                      />

                      <stop
                        offset="100%"
                        stopColor="#00366c"
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    stroke="#e0e3e6"
                    strokeDasharray="3 3"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="month"
                    axisLine={false}
                    tickLine={false}
                    tick={{
                      fill: "#737782",
                      fontSize: 11,
                    }}
                    dy={8}
                  />

                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{
                      fill: "#737782",
                      fontSize: 10,
                    }}
                    tickFormatter={(value) => `$${value / 1000}k`}
                    width={45}
                  />

                  <Tooltip
                    content={<PortfolioTooltip />}
                    cursor={{
                      stroke: "#c2c6d2",
                      strokeDasharray: "4 4",
                    }}
                  />

                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#00366c"
                    strokeWidth={3}
                    fill="url(#portfolioGradient)"
                    dot={false}
                    activeDot={{
                      r: 5,
                      fill: "#00366c",
                      stroke: "#ffffff",
                      strokeWidth: 2,
                    }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* Dashboard categories */}
            <div className="mt-6 grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-[#f7f9fc] p-3">
                <span className="material-symbols-outlined text-[19px] text-[#00366c]">
                  home
                </span>

                <p className="mt-2 text-xs text-[#737782]">Properties</p>

                <p className="mt-1 text-sm font-bold text-[#00366c]">
                  Assets
                </p>
              </div>

              <div className="rounded-xl bg-[#f7f9fc] p-3">
                <span className="material-symbols-outlined text-[19px] text-[#00366c]">
                  payments
                </span>

                <p className="mt-2 text-xs text-[#737782]">Activity</p>

                <p className="mt-1 text-sm font-bold text-[#00366c]">
                  Transactions
                </p>
              </div>

              <div className="rounded-xl bg-[#f7f9fc] p-3">
                <span className="material-symbols-outlined text-[19px] text-[#00366c]">
                  insights
                </span>

                <p className="mt-2 text-xs text-[#737782]">Overview</p>

                <p className="mt-1 text-sm font-bold text-[#00366c]">
                  Insights
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
