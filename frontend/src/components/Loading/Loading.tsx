import Spinner from "../Spinner";
import Text from "../Text";

import type { LoadingProps } from "./Loading.types";

export default function Loading({
  text = "Loading...",
  fullScreen = false,
  size = "lg",
  className = "",
  ...props
}: LoadingProps) {
  return (
    <div
      className={`
        flex
        flex-col
        items-center
        justify-center
        gap-4
        ${
          fullScreen
            ? "fixed inset-0 z-50 bg-white"
            : "py-10"
        }
        ${className}
      `}
      {...props}
    >
      <Spinner size={size} />

      <Text className="text-gray-500">
        {text}
      </Text>
    </div>
  );
}
