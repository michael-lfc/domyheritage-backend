import { useState } from "react";
import { Mic, SendHorizontal } from "lucide-react";

interface ChatInputProps {
  onSend: (message: string) => void;
}

const ChatInput = ({ onSend }: ChatInputProps) => {
  const [message, setMessage] = useState("");

  const send = () => {
    const value = message.trim();

    if (!value) return;

    onSend(value);
    setMessage("");
  };

  return (
    <div className="border-t border-slate-200 dark:border-white/10 p-4">
      <div className="flex items-center gap-3 rounded-full border border-slate-300 dark:border-white/10 bg-white dark:bg-white/5 px-4 py-2 backdrop-blur-xl">
        <button
          type="button"
          className="text-slate-500 hover:text-blue-600 transition-colors"
        >
          <Mic className="h-5 w-5" />
        </button>

        <input
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") send();
          }}
          placeholder="Ask Heritage AI about investments..."
          className="flex-1 bg-transparent outline-none text-slate-900 dark:text-white placeholder:text-slate-400"
        />

        <button
          type="button"
          onClick={send}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-white transition hover:bg-blue-700"
        >
          <SendHorizontal className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
};

export default ChatInput;
