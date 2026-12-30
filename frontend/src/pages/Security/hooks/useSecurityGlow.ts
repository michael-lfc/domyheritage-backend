import { useEffect, useRef } from "react";

export default function useSecurityGlow() {
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = glowRef.current;

    if (!element) return;

    const handleMove = (event: MouseEvent) => {
      const rect = element.getBoundingClientRect();

      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;

      element.style.setProperty("--x", `${x}px`);
      element.style.setProperty("--y", `${y}px`);
    };

    const handleLeave = () => {
      element.style.setProperty("--x", "50%");
      element.style.setProperty("--y", "50%");
    };

    element.addEventListener("mousemove", handleMove);
    element.addEventListener("mouseleave", handleLeave);

    return () => {
      element.removeEventListener("mousemove", handleMove);
      element.removeEventListener("mouseleave", handleLeave);
    };
  }, []);

  return glowRef;
}
