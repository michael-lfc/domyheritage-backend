import {
  Wallet,
  TrendingUp,
  Building2,
} from "lucide-react";

const stats = [
  {
    title: "Portfolio",
    value: "$2.4M",
    icon: Wallet,
  },
  {
    title: "Annual ROI",
    value: "8.4%",
    icon: TrendingUp,
  },
  {
    title: "Properties",
    value: "12",
    icon: Building2,
  },
];

const ProfileSummary = () => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {stats.map((item) => {
        const Icon = item.icon;

        return (
          <div
            key={item.title}
            className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 backdrop-blur-xl p-5"
          >
            <div className="flex items-center justify-between">
              <Icon className="w-6 h-6 text-blue-600 dark:text-blue-400" />

              <span className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {item.title}
              </span>
            </div>

            <h3 className="mt-5 text-3xl font-bold text-slate-900 dark:text-white">
              {item.value}
            </h3>
          </div>
        );
      })}
    </div>
  );
};

export default ProfileSummary;
