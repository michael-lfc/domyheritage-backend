import { Moon, Sun } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

export default function AIModeSwitcher() {
  const navigate = useNavigate();
  const location = useLocation();

  const isDarkMode = location.pathname.includes("/darkmode");

  const switchMode = () => {
    navigate(
      isDarkMode
        ? "/ai-assistant"
        : "/ai-assistant/darkmode",
    );
  };

  return (
    <button
      type="button"
      onClick={switchMode}
      aria-label={
        isDarkMode
          ? "Switch to light mode"
          : "Switch to dark mode"
      }
      className={`flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold transition ${
        isDarkMode
          ? "border-white/15 bg-white/5 text-white hover:bg-white/10"
          : "border-outline-variant bg-surface text-on-surface hover:bg-surface-container"
      }`}
    >
      {isDarkMode ? (
        <>
          <Sun size={15} />
          Light mode
        </>
      ) : (
        <>
          <Moon size={15} />
          Dark mode
        </>
      )}
    </button>
  );
}
