import { Bot } from "lucide-react";

const ChatHeader = () => {
  return (
    <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 px-6 py-4">
      <div className="flex items-center gap-3">
        <div className="relative">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-white">
            <Bot className="w-5 h-5" />
          </div>

          <span className="absolute -right-1 -bottom-1 h-3 w-3 rounded-full bg-green-500 border-2 border-white dark:border-slate-900" />
        </div>

        <div>
          <h2 className="font-semibold text-slate-900 dark:text-white">
            Heritage AI Advisor
          </h2>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Live Market Intelligence
          </p>
        </div>
      </div>

      <div className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700 dark:bg-green-500/20 dark:text-green-400">
        Online
      </div>
    </div>
  );
};

export default ChatHeader;
