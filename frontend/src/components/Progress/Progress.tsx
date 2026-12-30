import Text from "../Text";

import { barStyles, trackStyles } from "./Progress.styles";
import type { ProgressProps } from "./Progress.types";

export default function Progress({
  value,
  max = 100,
  showValue = false,
  className = "",
  ...props
}: ProgressProps) {
  const percentage = Math.min(
    Math.max((value / max) * 100, 0),
    100
  );

  return (
    <div
      className={className}
      {...props}
    >
      {showValue && (
        <Text className="mb-2">
          {Math.round(percentage)}%
        </Text>
      )}

      <div
        className={trackStyles}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
      >
        <div
          className={barStyles}
          style={{
            width: `${percentage}%`,
          }}
        />
      </div>
    </div>
  );
}
