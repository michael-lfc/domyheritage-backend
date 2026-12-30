import { useCallback, useRef } from "react";

export function useBalanceTilt() {
  const ref = useRef<HTMLElement | null>(null);

  const onMouseMove = useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      const element = ref.current;

      if (!element) return;

      const rect = element.getBoundingClientRect();

      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;

      element.style.transform = `perspective(1000px) rotateX(${
        (y - 0.5) * 2
      }deg) rotateY(${(x - 0.5) * -2}deg)`;
    },
    [],
  );

  const onMouseLeave = useCallback(() => {
    if (ref.current) {
      ref.current.style.transform = "none";
    }
  }, []);

  return {
    ref,
    onMouseMove,
    onMouseLeave,
  };
}
