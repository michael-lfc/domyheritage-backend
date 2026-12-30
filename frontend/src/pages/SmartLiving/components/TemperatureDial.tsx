interface TemperatureDialProps {
  temperature: number;
  status: string;
}

export default function TemperatureDial({
  temperature,
  status,
}: TemperatureDialProps) {
  const radius = 80;
  const circumference = 2 * Math.PI * radius;

  // 70% progress (matches the Stitch design)
  const progress = 0.7;
  const offset = circumference - circumference * progress;

  return (
    <div className="relative flex h-48 w-48 items-center justify-center">
      <svg
        className="h-full w-full -rotate-90"
        viewBox="0 0 192 192"
      >
        {/* Background Circle */}
        <circle
          cx="96"
          cy="96"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="12"
          className="text-surface-container"
        />

        {/* Progress Circle */}
        <circle
          cx="96"
          cy="96"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="text-primary transition-all duration-500"
        />
      </svg>

      {/* Temperature */}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-bold text-primary">
          {temperature}°C
        </span>

        <span className="mt-1 text-sm text-on-surface-variant">
          {status}
        </span>
      </div>
    </div>
  );
}
