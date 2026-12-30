import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Send,
  Sparkles,
  WandSparkles,
} from "lucide-react";
import { api } from "../../services/api";

interface UserProfile {
  first_name?: string;
  last_name?: string;
  avatar?: string | null;
  profile_image?: string | null;
  profile_picture?: string | null;
}

interface UserProfileResponse {
  success?: boolean;
  data?: UserProfile;
}

const DEFAULT_RESPONSE = `Hi Julianna, thank you for your patience. I've analyzed the recent movement for 3-bedroom residences in Chelsea. Based on the 48 most recent comps, we are seeing a 4.2% premium on units with terrace access like yours.

Given the current low inventory, I strongly suggest we move forward with the initial offer draft by Tuesday to maintain our leverage. How does your schedule look for a brief strategy call tomorrow afternoon?`;

const refinedResponses: Record<string, string> = {
  urgent: `Hi Julianna, thank you for your patience. I've reviewed the latest movement for 3-bedroom residences in Chelsea. The 48 most recent comps show a 4.2% premium for units with terrace access like yours.

Inventory is currently very limited, so timing is important. I recommend we finalize the initial offer draft by Tuesday to preserve our negotiating leverage. Are you available for a brief strategy call tomorrow afternoon?`,
  concise: `Hi Julianna, thanks for your patience. The latest 48 Chelsea comps show a 4.2% premium for 3-bedroom units with terrace access.

With inventory currently low, I recommend moving forward with the initial offer by Tuesday. Would you be available for a brief strategy call tomorrow afternoon?`,
  friendly: `Hi Julianna, thanks again for your patience. I've taken a close look at the latest 3-bedroom activity in Chelsea. Across 48 recent comps, homes with terrace access are commanding about a 4.2% premium.

Because inventory is currently quite limited, I think Tuesday would be a good target for getting the initial offer draft moving. Would you have a little time for a quick strategy call tomorrow afternoon?`,
};

export default function EditAISuggestion() {
  const [response, setResponse] = useState(DEFAULT_RESPONSE);
  const [instructions, setInstructions] = useState("");
  const [isRefining, setIsRefining] = useState(false);
  const [sent, setSent] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);

  useEffect(() => {
    let mounted = true;

    const loadProfile = async () => {
      try {
        const result = await api<UserProfileResponse>("/user/fetch-user");

        if (mounted && result?.data) {
          setProfile(result.data);
        }
      } catch (error) {
        console.error("Failed to load user profile:", error);
      } finally {
        if (mounted) {
          setIsLoadingProfile(false);
        }
      }
    };

    void loadProfile();

    return () => {
      mounted = false;
    };
  }, []);

  const getInitials = () => {
    const firstInitial = profile?.first_name?.trim().charAt(0) || "";
    const lastInitial = profile?.last_name?.trim().charAt(0) || "";

    const initials = `${firstInitial}${lastInitial}`.toUpperCase();

    return initials || "PA";
  };

  const avatarUrl =
    profile?.avatar ||
    profile?.profile_image ||
    profile?.profile_picture ||
    null;

  const handleRefine = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const instruction = instructions.trim().toLowerCase();

    if (!instruction) return;

    setIsRefining(true);
    setSent(false);

    window.setTimeout(() => {
      let nextResponse = response;

      if (
        instruction.includes("urgent") ||
        instruction.includes("stronger") ||
        instruction.includes("more direct")
      ) {
        nextResponse = refinedResponses.urgent;
      } else if (
        instruction.includes("short") ||
        instruction.includes("concise") ||
        instruction.includes("brief")
      ) {
        nextResponse = refinedResponses.concise;
      } else if (
        instruction.includes("friendly") ||
        instruction.includes("warmer") ||
        instruction.includes("casual")
      ) {
        nextResponse = refinedResponses.friendly;
      } else {
        nextResponse = `${response}\n\n${instruction
          .replace(/^./, (character) => character.toUpperCase())
          .replace(/[.!?]*$/, ".")}`;
      }

      setResponse(nextResponse);
      setInstructions("");
      setIsRefining(false);
    }, 700);
  };

  const handleSend = () => {
    if (!response.trim()) return;

    setSent(true);

    window.setTimeout(() => {
      setSent(false);
    }, 2500);
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e]">
      <header className="sticky top-0 z-50 border-b border-[#c2c6d2] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to="/"
              aria-label="Go back"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#00366c] transition hover:bg-[#f2f4f7] focus:outline-none focus:ring-2 focus:ring-[#00366c]/30"
            >
              <ArrowLeft size={21} />
            </Link>

            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight text-[#00366c] sm:text-xl">
                DomyHeritage AI
              </h1>
              <p className="hidden text-xs text-[#737782] sm:block">
                Response editor
              </p>
            </div>
          </div>

          <div
            className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-[#0b4d91] text-[11px] font-bold text-white"
            aria-label={
              isLoadingProfile
                ? "Loading user profile"
                : `Signed in as ${profile?.first_name || "user"}`
            }
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              getInitials()
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-5 pb-32 sm:gap-6 sm:px-6 sm:py-7">
        <section className="flex items-center gap-4 rounded-xl border border-[#c2c6d2] bg-white p-4 shadow-sm">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#e6e8eb] text-[#00366c]">
            <span className="text-sm font-bold">JV</span>
          </div>

          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#737782]">
              Conversation with
            </p>
            <p className="truncate text-lg font-semibold leading-tight text-[#00366c]">
              Julianna Vance
            </p>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-[#737782]">
              AI Suggested Response
            </h2>

            <div className="flex items-center gap-1.5 rounded-full bg-[#00366c]/5 px-3 py-1.5">
              <Sparkles size={14} className="text-[#00366c]" />
              <span className="text-[10px] font-bold tracking-wide text-[#00366c]">
                SMART DRAFT
              </span>
            </div>
          </div>

          <div className="group relative overflow-hidden rounded-[20px] border border-[#c2c6d2] bg-white shadow-sm transition focus-within:border-[#00366c] focus-within:ring-1 focus-within:ring-[#00366c]">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-r from-transparent via-[#0b4d91]/5 to-transparent opacity-0 transition-opacity duration-500 group-focus-within:opacity-100" />

            <textarea
              value={response}
              onChange={(event) => {
                setResponse(event.target.value);
                setSent(false);
              }}
              aria-label="AI suggested response"
              className="relative min-h-[300px] w-full resize-y border-0 bg-transparent p-4 pb-14 text-[15px] leading-7 text-[#191c1e] outline-none ring-0 placeholder:text-[#737782] focus:border-0 focus:outline-none focus:ring-0 sm:min-h-[320px] sm:p-5 sm:pb-14 sm:text-base"
              placeholder="Refine the AI message here..."
            />

            <div className="pointer-events-none absolute bottom-4 right-4 flex items-center gap-2 opacity-40">
              <Sparkles size={13} className="text-[#00366c]" />
              <span className="text-[10px] font-medium text-[#424751]">
                DomyHeritage AI v2.4
              </span>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#c2c6d2]/50 bg-[#f2f4f7] p-4">
            <div className="mb-2 flex items-center gap-2">
              <Sparkles size={18} className="text-[#00366c]" />
              <span className="text-xs font-medium text-[#737782]">
                Market Basis
              </span>
            </div>
            <p className="text-sm font-semibold leading-5 text-[#191c1e]">
              Based on 48 recent comps in Chelsea
            </p>
          </div>

          <div className="rounded-xl border border-[#c2c6d2]/50 bg-[#f2f4f7] p-4">
            <div className="mb-2 flex items-center gap-2">
              <CheckCircle2 size={18} className="text-emerald-600" />
              <span className="text-xs font-medium text-[#737782]">
                AI Logic
              </span>
            </div>
            <p className="text-sm font-semibold leading-5 text-[#191c1e]">
              Maintains 98% confidence score
            </p>
          </div>
        </section>

        <section>
          <form onSubmit={handleRefine} className="flex flex-col gap-2">
            <label
              htmlFor="refine-instructions"
              className="ml-1 text-xs font-medium text-[#737782]"
            >
              Refine with instructions
            </label>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="refine-instructions"
                type="text"
                value={instructions}
                onChange={(event) => setInstructions(event.target.value)}
                disabled={isRefining}
                placeholder="e.g. “Make it more urgent”"
                className="min-w-0 flex-1 rounded-xl border border-[#c2c6d2] bg-[#eceef1] px-4 py-3 text-sm text-[#191c1e] outline-none transition placeholder:text-[#737782] focus:border-[#00366c] focus:ring-1 focus:ring-[#00366c] disabled:cursor-not-allowed disabled:opacity-60"
              />

              <button
                type="submit"
                disabled={isRefining || !instructions.trim()}
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#795900]/20 bg-[#ffc641] px-5 text-sm font-bold text-[#261a00] transition hover:brightness-95 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <WandSparkles
                  size={18}
                  className={isRefining ? "animate-spin" : ""}
                />
                {isRefining ? "Refining..." : "Refine"}
              </button>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {[
                "Make it more urgent",
                "Make it concise",
                "Make it friendlier",
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  disabled={isRefining}
                  onClick={() => setInstructions(suggestion)}
                  className="rounded-full border border-[#c2c6d2] bg-white px-3 py-1.5 text-xs font-medium text-[#424751] transition hover:border-[#00366c] hover:text-[#00366c] disabled:opacity-50"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </form>
        </section>
      </main>

      <footer className="fixed inset-x-0 bottom-0 z-40 border-t border-[#c2c6d2] bg-white/90 px-4 py-3 backdrop-blur-md sm:px-6 sm:py-4">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-2">
          <button
            type="button"
            onClick={handleSend}
            disabled={!response.trim() || sent}
            className="flex w-full min-h-12 items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-[#00366c]/10 transition hover:bg-[#0b4d91] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
          >
            {sent ? <CheckCircle2 size={20} /> : <Send size={20} />}
            {sent ? "Sent to Buyer" : "Send to Buyer"}
          </button>

          <p className="text-center text-[10px] leading-4 text-[#737782] sm:text-xs">
            {sent
              ? "Response sent and recorded in the negotiation history."
              : "This response will be recorded in the negotiation history."}
          </p>
        </div>
      </footer>
    </div>
  );
}
