import { Sparkles } from "lucide-react";
import { formatGreeting } from "../utils/aiHelpers";

const WelcomeBanner = () => {
  return (
    <div className="space-y-2">
      <h1 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white">
        {formatGreeting()}, Member.
      </h1>

      <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
        <Sparkles className="w-5 h-5 text-yellow-500" />
        <span>
          Your investment profile is optimized for{" "}
          <span className="font-semibold text-blue-600 dark:text-blue-400">
            Capital Growth
          </span>
        </span>
      </div>
    </div>
  );
};

export default WelcomeBanner;
