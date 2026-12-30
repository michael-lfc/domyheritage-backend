import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  ArrowRight,
  Bot,
  CircleDollarSign,
  Heart,
  Loader2,
  Mic,
  Send,
  Sparkles,
  Star,
  TrendingUp,
  X,
} from "lucide-react";

/* ============================================================================
   Speech Recognition browser typings
   ============================================================================ */

interface DomySpeechRecognitionEvent extends Event {
  readonly results: SpeechRecognitionResultList;
}

interface DomySpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: Event) => void) | null;
  onresult: ((event: DomySpeechRecognitionEvent) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface DomySpeechRecognitionConstructor {
  new (): DomySpeechRecognition;
}

interface DomySpeechRecognitionWindow extends Window {
  SpeechRecognition?: DomySpeechRecognitionConstructor;
  webkitSpeechRecognition?: DomySpeechRecognitionConstructor;
}

/* ============================================================================
   Types
   ============================================================================ */

interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
}

interface QuickAction {
  label: string;
  icon: typeof Sparkles;
  prompt: string;
}

interface ApiResponse {
  success?: boolean;
  data?: {
    response?: string;
  };
  response?: string;
  message?: string;
}

/* ============================================================================
   Constants
   ============================================================================ */

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "/api/v1"
).replace(/\/$/, "");

const STORAGE_KEY = "domyheritage_ai_dark_messages";

const QUICK_ACTIONS: QuickAction[] = [
  {
    label: "Find properties",
    icon: Sparkles,
    prompt: "Help me find properties available for sale.",
  },
  {
    label: "Investment opportunities",
    icon: TrendingUp,
    prompt: "Show me investment opportunities on DomyHeritage.",
  },
  {
    label: "Properties in Lagos",
    icon: CircleDollarSign,
    prompt: "What properties are available in Lagos?",
  },
  {
    label: "My favorites",
    icon: Heart,
    prompt: "How can I view my favorite properties?",
  },
];

/* ============================================================================
   Helpers
   ============================================================================ */

function createMessageId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function getStoredMessages(): AssistantMessage[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);

    if (!stored) {
      return [];
    }

    const parsed: unknown = JSON.parse(stored);

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter((item): item is AssistantMessage => {
      if (!item || typeof item !== "object") {
        return false;
      }

      const value = item as Record<string, unknown>;

      return (
        typeof value.id === "string" &&
        (value.role === "user" || value.role === "assistant") &&
        typeof value.content === "string" &&
        typeof value.createdAt === "number"
      );
    });
  } catch {
    return [];
  }
}

function getApiResponseMessage(payload: ApiResponse): string {
  return (
    payload.data?.response ||
    payload.response ||
    payload.message ||
    "I couldn't generate a response right now. Please try again."
  );
}

function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem("access_token");

  return token
    ? {
        Authorization: `Bearer ${token}`,
      }
    : {};
}

function formatTime(timestamp: number): string {
  return new Intl.DateTimeFormat("en-NG", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestamp));
}

/* ============================================================================
   Component
   ============================================================================ */

export default function AIAssistantDarkmode() {
  const [messages, setMessages] = useState<AssistantMessage[]>(() =>
    getStoredMessages(),
  );
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [error, setError] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(true);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<DomySpeechRecognition | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const hasMessages = messages.length > 0;

  const assistantMessages = useMemo(
    () => messages.filter((message) => message.role === "assistant"),
    [messages],
  );

  /* --------------------------------------------------------------------------
     Persist conversation
     -------------------------------------------------------------------------- */

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // Ignore storage failures.
    }
  }, [messages]);

  /* --------------------------------------------------------------------------
     Scroll to newest message
     -------------------------------------------------------------------------- */

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages, isLoading]);

  /* --------------------------------------------------------------------------
     Speech recognition setup
     -------------------------------------------------------------------------- */

  useEffect(() => {
    const speechWindow = window as DomySpeechRecognitionWindow;

    const SpeechRecognition =
      speechWindow.SpeechRecognition ||
      speechWindow.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setSpeechSupported(false);
      return;
    }

    setSpeechSupported(true);

    const recognition = new SpeechRecognition();

    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-NG";

    recognition.onstart = () => {
      setIsListening(true);
      setError("");
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.onerror = () => {
      setIsListening(false);
      setError("Voice input could not be started. Please try again.");
    };

    recognition.onresult = (event: DomySpeechRecognitionEvent) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript || "")
        .join(" ")
        .trim();

      if (transcript) {
        setInput((current) =>
          current.trim()
            ? `${current.trim()} ${transcript}`
            : transcript,
        );
      }
    };

    recognitionRef.current = recognition;

    return () => {
      try {
        recognition.stop();
      } catch {
        // Recognition may already be stopped.
      }

      recognitionRef.current = null;
    };
  }, []);

  /* --------------------------------------------------------------------------
     Voice input
     -------------------------------------------------------------------------- */

  const toggleListening = () => {
    const recognition = recognitionRef.current;

    if (!recognition) {
      setError("Voice input is not supported by this browser.");
      return;
    }

    if (isListening) {
      try {
        recognition.stop();
      } catch {
        setIsListening(false);
      }

      return;
    }

    setError("");

    try {
      recognition.start();
    } catch {
      setIsListening(false);
      setError("Unable to start voice input. Please try again.");
    }
  };

  /* --------------------------------------------------------------------------
     Ask AI
     -------------------------------------------------------------------------- */

  const askAssistant = async (prompt: string) => {
    const trimmedPrompt = prompt.trim();

    if (!trimmedPrompt || isLoading) {
      return;
    }

    setError("");
    setShowSuggestions(false);

    const userMessage: AssistantMessage = {
      id: createMessageId(),
      role: "user",
      content: trimmedPrompt,
      createdAt: Date.now(),
    };

    setMessages((current) => [...current, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/ai/assistant`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          prompt: trimmedPrompt,
        }),
      });

      let payload: ApiResponse = {};

      try {
        payload = (await response.json()) as ApiResponse;
      } catch {
        payload = {};
      }

      if (!response.ok) {
        throw new Error(
          payload.message ||
            `Request failed with status ${response.status}.`,
        );
      }

      const assistantMessage: AssistantMessage = {
        id: createMessageId(),
        role: "assistant",
        content: getApiResponseMessage(payload),
        createdAt: Date.now(),
      };

      setMessages((current) => [...current, assistantMessage]);
    } catch (requestError) {
      const message =
        requestError instanceof Error
          ? requestError.message
          : "Something went wrong while contacting the AI assistant.";

      setError(message);

      const assistantMessage: AssistantMessage = {
        id: createMessageId(),
        role: "assistant",
        content:
          "I couldn't connect to the DomyHeritage AI Assistant right now. Please check your connection and try again.",
        createdAt: Date.now(),
      };

      setMessages((current) => [...current, assistantMessage]);
    } finally {
      setIsLoading(false);

      window.setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
  };

  /* --------------------------------------------------------------------------
     Form submit
     -------------------------------------------------------------------------- */

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await askAssistant(input);
  };

  /* --------------------------------------------------------------------------
     Clear conversation
     -------------------------------------------------------------------------- */

  const clearConversation = () => {
    if (isLoading) {
      return;
    }

    setMessages([]);
    setError("");
    setShowSuggestions(true);

    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage failures.
    }

    inputRef.current?.focus();
  };

  /* --------------------------------------------------------------------------
     Render
     -------------------------------------------------------------------------- */

  return (
    <div className="min-h-screen bg-[#050b14] text-white">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col">
        {/* Header */}
        <header className="sticky top-0 z-20 border-b border-white/10 bg-[#050b14]/95 px-4 py-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0b4d91] shadow-lg shadow-[#0b4d91]/20">
                <Bot className="h-6 w-6" />
              </div>

              <div className="min-w-0">
                <h1 className="truncate text-base font-bold sm:text-lg">
                  DomyHeritage AI
                </h1>

                <div className="flex items-center gap-2 text-xs text-white/55">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  <span>Real estate assistant</span>
                </div>
              </div>
            </div>

            {hasMessages && (
              <button
                type="button"
                onClick={clearConversation}
                disabled={isLoading}
                className="rounded-xl border border-white/10 px-3 py-2 text-xs font-medium text-white/60 transition hover:border-white/20 hover:bg-white/5 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                Clear chat
              </button>
            )}
          </div>
        </header>

        {/* Main */}
        <main className="flex flex-1 flex-col px-4 pb-5 pt-6 sm:px-6 lg:px-8">
          {!hasMessages ? (
            <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center">
              <div className="mb-8 text-center">
                <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-3xl border border-white/10 bg-white/[0.04]">
                  <Sparkles className="h-8 w-8 text-[#ffc641]" />
                </div>

                <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                  How can I help you?
                </h2>

                <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-white/55 sm:text-base">
                  Ask about DomyHeritage properties, locations, prices,
                  availability, investments, or your real estate journey.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {QUICK_ACTIONS.map((action) => {
                  const Icon = action.icon;

                  return (
                    <button
                      key={action.label}
                      type="button"
                      onClick={() => askAssistant(action.prompt)}
                      className="group flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.035] p-4 text-left transition hover:border-[#0b4d91]/60 hover:bg-white/[0.06]"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0b4d91]/20 text-[#6ba8e8]">
                        <Icon className="h-5 w-5" />
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">
                          {action.label}
                        </span>
                        <span className="mt-1 block text-xs text-white/45">
                          {action.prompt}
                        </span>
                      </span>

                      <ArrowRight className="h-4 w-4 shrink-0 text-white/25 transition group-hover:translate-x-1 group-hover:text-white/60" />
                    </button>
                  );
                })}
              </div>
            </section>
          ) : (
            <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/35">
                    Conversation
                  </p>

                  <p className="mt-1 text-sm text-white/50">
                    {assistantMessages.length} AI response
                    {assistantMessages.length === 1 ? "" : "s"}
                  </p>
                </div>

                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0b4d91]/15">
                  <Bot className="h-4 w-4 text-[#6ba8e8]" />
                </div>
              </div>

              <div className="flex-1 space-y-5">
                {messages.map((message) => {
                  const isUser = message.role === "user";

                  return (
                    <div
                      key={message.id}
                      className={`flex ${
                        isUser ? "justify-end" : "justify-start"
                      }`}
                    >
                      <div
                        className={`max-w-[88%] sm:max-w-[78%] ${
                          isUser ? "items-end" : "items-start"
                        }`}
                      >
                        <div
                          className={`rounded-2xl px-4 py-3 ${
                            isUser
                              ? "rounded-br-md bg-[#0b4d91] text-white"
                              : "rounded-bl-md border border-white/10 bg-white/[0.045] text-white/90"
                          }`}
                        >
                          <p className="whitespace-pre-wrap text-sm leading-6">
                            {message.content}
                          </p>
                        </div>

                        <div
                          className={`mt-1.5 text-[10px] text-white/25 ${
                            isUser ? "text-right" : "text-left"
                          }`}
                        >
                          {formatTime(message.createdAt)}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {isLoading && (
                  <div className="flex justify-start">
                    <div className="rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.045] px-4 py-3">
                      <div className="flex items-center gap-2 text-sm text-white/50">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Thinking...</span>
                      </div>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            </section>
          )}

          {/* Error */}
          {error && (
            <div className="mx-auto mt-4 flex w-full max-w-4xl items-center justify-between gap-3 rounded-xl border border-red-400/20 bg-red-400/5 px-4 py-3 text-xs text-red-200">
              <span>{error}</span>

              <button
                type="button"
                onClick={() => setError("")}
                className="shrink-0 rounded-lg p-1 text-red-200/60 hover:bg-white/5 hover:text-red-200"
                aria-label="Dismiss error"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Composer */}
          <div className="mx-auto mt-5 w-full max-w-4xl">
            {showSuggestions && hasMessages && (
              <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
                {QUICK_ACTIONS.map((action) => (
                  <button
                    key={action.label}
                    type="button"
                    onClick={() => askAssistant(action.prompt)}
                    disabled={isLoading}
                    className="flex shrink-0 items-center gap-2 rounded-full border border-white/10 bg-white/[0.035] px-3 py-2 text-xs text-white/55 transition hover:border-white/20 hover:bg-white/[0.06] hover:text-white disabled:opacity-40"
                  >
                    <action.icon className="h-3.5 w-3.5" />
                    {action.label}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="rounded-2xl border border-white/10 bg-white/[0.045] p-2 shadow-2xl shadow-black/20 focus-within:border-[#0b4d91]/60">
                <div className="flex items-end gap-2">
                  {speechSupported && (
                    <button
                      type="button"
                      onClick={toggleListening}
                      disabled={isLoading}
                      aria-label={
                        isListening
                          ? "Stop voice input"
                          : "Start voice input"
                      }
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition ${
                        isListening
                          ? "bg-red-500/15 text-red-300"
                          : "text-white/45 hover:bg-white/5 hover:text-white"
                      } disabled:cursor-not-allowed disabled:opacity-40`}
                    >
                      <Mic
                        className={`h-5 w-5 ${
                          isListening ? "animate-pulse" : ""
                        }`}
                      />
                    </button>
                  )}

                  <input
                    ref={inputRef}
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    placeholder={
                      isListening
                        ? "Listening..."
                        : "Ask DomyHeritage AI anything..."
                    }
                    disabled={isLoading}
                    autoComplete="off"
                    className="min-w-0 flex-1 bg-transparent px-2 py-3 text-sm text-white outline-none placeholder:text-white/25 disabled:cursor-not-allowed"
                  />

                  <button
                    type="submit"
                    disabled={!input.trim() || isLoading}
                    aria-label="Send message"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0b4d91] text-white transition hover:bg-[#0d5ca8] disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    {isLoading ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <Send className="h-5 w-5" />
                    )}
                  </button>
                </div>
              </div>
            </form>

            <div className="mt-2 flex items-center justify-between px-1 text-[10px] text-white/25">
              <span>
                DomyHeritage AI uses approved property data for listing
                questions.
              </span>

              <span className="hidden sm:inline">
                <Star className="mr-1 inline h-3 w-3" />
                AI Assistant
              </span>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
