import { useCallback, useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  FileText,
  Image as ImageIcon,
  MoreVertical,
  Paperclip,
  Plus,
  RefreshCw,
  Send,
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import api from "../../services/api";

type Message = {
  id: number;
  sender: "ai" | "user" | "other";
  text: string;
  time: string;
};

type UploadedAttachment = {
  name: string;
  url: string;
  type: string;
};

type AiAssistantResponse = {
  success?: boolean;
  data?: {
    response?: string;
  };
};

const initialMessages: Message[] = [
  {
    id: 1,
    sender: "other",
    text: "Hi David, I wanted to follow up regarding the property discussion.",
    time: "10:18 AM",
  },
  {
    id: 2,
    sender: "user",
    text: "Sure. I have reviewed the latest details and I'm ready to continue.",
    time: "10:21 AM",
  },
  {
    id: 3,
    sender: "other",
    text: "Great. Please let me know if you would like me to clarify anything.",
    time: "10:23 AM",
  },
];

const fallbackSuggestions = [
  "Thanks for the update. I'll review the details and get back to you shortly.",
  "I appreciate the information. Could you please share the latest terms?",
  "That works for me. Let's proceed with the next steps.",
];

const MAX_FILE_SIZE = 5 * 1024 * 1024;

/*
 * The backend AI endpoint is rate limited to:
 * 1 request every 2 seconds.
 *
 * Keep the timestamp locally so rapid UI actions do not
 * accidentally create multiple requests inside that window.
 */
const AI_REQUEST_INTERVAL_MS = 2000;

export default function HeritageAISuggestedResponses() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastAiRequestAtRef = useRef(0);

  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [message, setMessage] = useState("");
  const [selectedSuggestion, setSelectedSuggestion] = useState("");
  const [suggestions, setSuggestions] =
    useState<string[]>(fallbackSuggestions);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const [attachments, setAttachments] = useState<
    UploadedAttachment[]
  >([]);

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const [loadingSuggestions, setLoadingSuggestions] =
    useState(false);
  const [aiError, setAiError] = useState("");

  /*
   * Build a useful prompt from the current conversation.
   *
   * The backend documentation specifies:
   *
   * POST /api/v1/ai/assistant
   *
   * {
   *   "prompt": "..."
   * }
   *
   * The backend owns the AI persona/instructions.
   * The frontend therefore only supplies the conversation
   * context and the user's communication need.
   */
  const buildAiPrompt = useCallback(
    (currentMessage = "") => {
      const conversation = messages
        .slice(-10)
        .map((item) => {
          const speaker =
            item.sender === "user"
              ? "User"
              : item.sender === "ai"
                ? "AI"
                : "Other participant";

          return `${speaker}: ${item.text}`;
        })
        .join("\n");

      const trimmedCurrentMessage = currentMessage.trim();

      return [
        "Generate one professional, natural suggested response for this real-estate conversation.",
        "Keep it concise and ready to send.",
        "Do not add quotation marks.",
        "Do not explain the response.",
        "Return only the response text.",
        "",
        "Conversation:",
        conversation || "No previous conversation.",
        "",
        trimmedCurrentMessage
          ? `Drafting message: ${trimmedCurrentMessage}`
          : "Suggest an appropriate next response based on the conversation.",
      ].join("\n");
    },
    [messages],
  );

  /*
   * Generate a dynamic suggestion from Heritage AI.
   *
   * The endpoint returns one response, so that response becomes
   * the first/current AI suggestion while the other UI choices
   * remain available as fallbacks.
   */
  const generateSuggestions = useCallback(
    async (currentMessage = "", force = false) => {
      const now = Date.now();

      if (
        !force &&
        now - lastAiRequestAtRef.current <
          AI_REQUEST_INTERVAL_MS
      ) {
        return;
      }

      lastAiRequestAtRef.current = now;

      setLoadingSuggestions(true);
      setAiError("");

      try {
        const response = await api<AiAssistantResponse>(
          "/ai/assistant",
          {
            method: "POST",
            body: JSON.stringify({
              prompt: buildAiPrompt(currentMessage),
            }),
          },
        );

        const aiResponse =
          response?.data?.response?.trim() || "";

        if (!aiResponse) {
          throw new Error(
            "Heritage AI did not return a suggested response.",
          );
        }

        setSuggestions((current) => {
          const remaining = current.filter(
            (item) =>
              item.trim().toLowerCase() !==
              aiResponse.trim().toLowerCase(),
          );

          return [
            aiResponse,
            ...remaining,
          ].slice(0, 3);
        });
      } catch (error) {
        setAiError(
          error instanceof Error
            ? error.message
            : "Unable to generate AI suggestions.",
        );
      } finally {
        setLoadingSuggestions(false);
      }
    },
    [buildAiPrompt],
  );

  /*
   * Generate an initial AI suggestion when the page opens.
   */
  useEffect(() => {
    void generateSuggestions();
  }, [generateSuggestions]);

  const openAttachmentPicker = () => {
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    setUploadError("");

    if (file.size > MAX_FILE_SIZE) {
      setUploadError("File size must not exceed 5 MB.");
      event.target.value = "";
      return;
    }

    const isAllowedType =
      file.type.startsWith("image/") ||
      file.type === "application/pdf";

    if (!isAllowedType) {
      setUploadError(
        "Only image or PDF files are allowed.",
      );
      event.target.value = "";
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    setUploading(true);

    try {
      const response = await api<{
        success?: boolean;
        data?: {
          url?: string;
          secure_url?: string;
          public_id?: string;
        };
        url?: string;
        secure_url?: string;
      }>("/upload", {
        method: "POST",
        body: formData,
      });

      const uploadedUrl =
        response?.data?.secure_url ||
        response?.data?.url ||
        response?.secure_url ||
        response?.url ||
        "";

      setAttachments((current) => [
        ...current,
        {
          name: file.name,
          url: uploadedUrl,
          type: file.type,
        },
      ]);
    } catch (error) {
      setUploadError(
        error instanceof Error
          ? error.message
          : "Unable to upload the file.",
      );
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  const removeAttachment = (name: string) => {
    setAttachments((current) =>
      current.filter(
        (attachment) => attachment.name !== name,
      ),
    );
  };

  const selectSuggestion = (suggestion: string) => {
    setSelectedSuggestion(suggestion);
    setPreviewOpen(true);
  };

  const sendMessage = async (event?: FormEvent) => {
    event?.preventDefault();

    const trimmed = message.trim();

    if (!trimmed) {
      return;
    }

    const userMessage: Message = {
      id: Date.now(),
      sender: "user",
      text: trimmed,
      time: new Date().toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      }),
    };

    setMessages((current) => [
      ...current,
      userMessage,
    ]);

    setMessage("");

    /*
     * Refresh AI suggestions using the message that was just
     * sent. We pass it directly because React state updates
     * are asynchronous.
     */
    await generateSuggestions(trimmed, true);
  };

  const useResponse = () => {
    if (!selectedSuggestion) {
      return;
    }

    setMessage(selectedSuggestion);
    setPreviewOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e]">
      <header className="sticky top-0 z-50 border-b border-[#dfe2e8] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/messages")}
              className="rounded-lg p-2 text-[#42474f] hover:bg-[#f0f2f5]"
              aria-label="Back to messages"
            >
              <ArrowLeft size={21} />
            </button>

            <div>
              <h1 className="text-base font-bold sm:text-lg">
                AI Suggested Responses
              </h1>
              <p className="text-xs text-[#777b83]">
                Heritage AI communication assistant
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate("/settings")}
            className="rounded-xl border border-[#dfe2e8] p-2.5 text-[#42474f] hover:bg-[#f5f6f8]"
            aria-label="Settings"
          >
            <Settings size={19} />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-5 sm:px-6 sm:py-8 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <section className="overflow-hidden rounded-2xl border border-[#dfe2e8] bg-white shadow-sm">
            <div className="border-b border-[#dfe2e8] px-4 py-4 sm:px-6">
              <div className="flex items-center justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e7f0ff] text-[#00366c]">
                    <Sparkles size={20} />
                  </div>

                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-bold sm:text-base">
                      EstateComm Hub
                    </h2>
                    <p className="truncate text-xs text-[#777b83]">
                      Skyline Heights - Unit 402
                    </p>
                  </div>
                </div>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setMenuOpen((value) => !value)
                    }
                    className="rounded-lg p-2 text-[#555b63] hover:bg-[#f2f4f7]"
                    aria-label="More options"
                  >
                    <MoreVertical size={19} />
                  </button>

                  {menuOpen && (
                    <div className="absolute right-0 top-11 z-20 w-44 rounded-xl border border-[#dfe2e8] bg-white p-1.5 shadow-xl">
                      <button
                        type="button"
                        onClick={() => setMenuOpen(false)}
                        className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-[#f3f5f8]"
                      >
                        Conversation details
                      </button>

                      <button
                        type="button"
                        onClick={() => setMenuOpen(false)}
                        className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-[#f3f5f8]"
                      >
                        Archive conversation
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-5 bg-[#f7f9fc] px-4 py-6 sm:px-6">
              {messages.map((item) => (
                <div
                  key={item.id}
                  className={`flex ${
                    item.sender === "user"
                      ? "justify-end"
                      : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[88%] sm:max-w-[75%] ${
                      item.sender === "user"
                        ? "text-right"
                        : "text-left"
                    }`}
                  >
                    <div className="mb-1 flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#454a52]">
                        {item.sender === "user"
                          ? "You"
                          : "Julian Vane"}
                      </span>

                      <span className="text-[10px] text-[#858990]">
                        {item.time}
                      </span>
                    </div>

                    <div
                      className={`rounded-2xl px-4 py-3 text-sm leading-6 shadow-sm ${
                        item.sender === "user"
                          ? "rounded-tr-md bg-[#00366c] text-white"
                          : "rounded-tl-md border border-[#e0e3e8] bg-white text-[#30343a]"
                      }`}
                    >
                      {item.text}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-[#dfe2e8] bg-white p-4 sm:p-6">
              <div className="mb-4 rounded-2xl border border-[#dbe5f1] bg-[#f5f9ff] p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Sparkles
                      size={17}
                      className="text-[#00366c]"
                    />

                    <p className="text-sm font-bold text-[#00366c]">
                      Heritage AI suggestions
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      void generateSuggestions(
                        message,
                        true,
                      )
                    }
                    disabled={loadingSuggestions}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#cfdceb] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#00366c] transition hover:bg-[#edf4ff] disabled:cursor-not-allowed disabled:opacity-50"
                    aria-label="Refresh AI suggestions"
                  >
                    <RefreshCw
                      size={13}
                      className={
                        loadingSuggestions
                          ? "animate-spin"
                          : ""
                      }
                    />
                    Refresh
                  </button>
                </div>

                {loadingSuggestions && (
                  <div className="mb-3 flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-medium text-[#00366c]">
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#c9d7e8] border-t-[#00366c]" />
                    Heritage AI is generating a response...
                  </div>
                )}

                {aiError && (
                  <div className="mb-3 rounded-xl border border-[#f0caca] bg-[#fff5f5] px-3 py-2 text-xs font-medium text-[#a32121]">
                    {aiError}
                  </div>
                )}

                <div className="space-y-2">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() =>
                        selectSuggestion(suggestion)
                      }
                      className="w-full rounded-xl border border-[#dbe2eb] bg-white px-3 py-3 text-left text-sm leading-5 text-[#30343a] transition hover:border-[#00366c] hover:bg-[#f8fbff]"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                onChange={handleFileSelected}
              />

              {attachments.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-2">
                  {attachments.map((attachment) => (
                    <div
                      key={`${attachment.name}-${attachment.url}`}
                      className="flex max-w-full items-center gap-2 rounded-lg bg-[#edf2f8] px-3 py-2 text-xs font-medium text-[#29405b]"
                    >
                      {attachment.type.startsWith(
                        "image/",
                      ) ? (
                        <ImageIcon size={14} />
                      ) : (
                        <FileText size={14} />
                      )}

                      <span className="max-w-[180px] truncate">
                        {attachment.name}
                      </span>

                      {attachment.url && (
                        <a
                          href={attachment.url}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-[#00366c] hover:underline"
                        >
                          View
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          removeAttachment(
                            attachment.name,
                          )
                        }
                        className="rounded-full p-0.5 hover:bg-white"
                        aria-label={`Remove ${attachment.name}`}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {uploadError && (
                <div className="mb-3 rounded-xl border border-[#f0caca] bg-[#fff5f5] px-3 py-2 text-xs font-medium text-[#a32121]">
                  {uploadError}
                </div>
              )}

              {uploading && (
                <div className="mb-3 flex items-center gap-2 rounded-xl bg-[#f5f8fc] px-3 py-2 text-xs font-medium text-[#00366c]">
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#c9d7e8] border-t-[#00366c]" />
                  Uploading attachment...
                </div>
              )}

              <form onSubmit={sendMessage}>
                <div className="flex items-end gap-2 rounded-2xl border border-[#c7cbd2] bg-[#fafbfc] p-2 focus-within:border-[#00366c] focus-within:ring-2 focus-within:ring-[#00366c]/10">
                  <button
                    type="button"
                    onClick={openAttachmentPicker}
                    disabled={uploading}
                    className="rounded-xl p-2.5 text-[#555b63] hover:bg-[#edf0f4] disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Add attachment"
                  >
                    <Plus size={20} />
                  </button>

                  <textarea
                    value={message}
                    onChange={(event) =>
                      setMessage(event.target.value)
                    }
                    onKeyDown={(event) => {
                      if (
                        event.key === "Enter" &&
                        !event.shiftKey
                      ) {
                        event.preventDefault();
                        void sendMessage();
                      }
                    }}
                    rows={1}
                    placeholder="Write a message..."
                    className="max-h-28 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none placeholder:text-[#898d94]"
                  />

                  <button
                    type="button"
                    onClick={openAttachmentPicker}
                    disabled={uploading}
                    className="hidden rounded-xl p-2.5 text-[#555b63] hover:bg-[#edf0f4] disabled:cursor-not-allowed disabled:opacity-40 sm:block"
                    aria-label="Attach file"
                  >
                    <Paperclip size={19} />
                  </button>

                  <button
                    type="button"
                    onClick={openAttachmentPicker}
                    disabled={uploading}
                    className="hidden rounded-xl p-2.5 text-[#555b63] hover:bg-[#edf0f4] disabled:cursor-not-allowed disabled:opacity-40 sm:block"
                    aria-label="Add image"
                  >
                    <ImageIcon size={19} />
                  </button>

                  <button
                    type="submit"
                    disabled={!message.trim()}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00366c] text-white transition hover:bg-[#002b57] disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Send message"
                  >
                    <Send size={17} />
                  </button>
                </div>

                <p className="mt-2 hidden text-[10px] text-[#858990] sm:block">
                  Press Enter to send · Shift + Enter for a new
                  line
                </p>
              </form>
            </div>
          </section>

          <aside className="hidden rounded-2xl border border-[#dfe2e8] bg-white p-6 shadow-sm lg:block">
            <div className="mb-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#777b83]">
                AI response assistant
              </p>

              <h2 className="mt-1 text-lg font-bold">
                Suggested Responses
              </h2>

              <p className="mt-2 text-sm leading-6 text-[#686d75]">
                Choose a suggested response to preview it
                before adding it to your message.
              </p>
            </div>

            <div className="space-y-3">
              {suggestions.map((suggestion, index) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() =>
                    selectSuggestion(suggestion)
                  }
                  className="w-full rounded-xl border border-[#e0e3e8] p-4 text-left transition hover:border-[#00366c] hover:bg-[#f8fbff]"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#00366c]">
                      Response {index + 1}
                    </span>

                    <ArrowLeft
                      size={15}
                      className="rotate-180 text-[#00366c]"
                    />
                  </div>

                  <p className="text-sm leading-6 text-[#40454d]">
                    {suggestion}
                  </p>
                </button>
              ))}
            </div>

            <div className="mt-6 rounded-xl bg-[#f5f8fc] p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e7f0ff] text-[#00366c]">
                  <Check size={17} />
                </div>

                <div>
                  <p className="text-xs font-bold text-[#30343a]">
                    Keep it professional
                  </p>

                  <p className="mt-1 text-xs leading-5 text-[#686d75]">
                    Review the suggested response before using
                    it in the conversation.
                  </p>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {previewOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#dfe2e8] px-5 py-4">
              <div>
                <h2 className="text-base font-bold">
                  Preview Response
                </h2>

                <p className="mt-0.5 text-xs text-[#777b83]">
                  Review before using
                </p>
              </div>

              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="rounded-lg p-2 text-[#555b63] hover:bg-[#f1f3f5]"
                aria-label="Close preview"
              >
                <X size={19} />
              </button>
            </div>

            <div className="p-5">
              <div className="rounded-xl border border-[#dfe5ec] bg-[#f8fafc] p-4">
                <p className="text-sm leading-6 text-[#30343a]">
                  {selectedSuggestion}
                </p>
              </div>

              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="rounded-xl border border-[#c7cbd2] px-4 py-2.5 text-sm font-semibold text-[#30343a] hover:bg-[#f5f6f8]"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={useResponse}
                  className="rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#002b57]"
                >
                  Use Response
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
