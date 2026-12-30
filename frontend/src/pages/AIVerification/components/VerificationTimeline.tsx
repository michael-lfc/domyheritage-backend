type VerificationState = "completed" | "active" | "pending";

type VerificationStepProps = {
  title: string;
  status: string;
  description: string;
  state: VerificationState;
  progress?: number;
};

type VerificationTimelineProps = {
  documentState: VerificationState;
  documentStatus: string;
  documentDescription: string;
  imageState: VerificationState;
  imageStatus: string;
  imageDescription: string;
  titleState: VerificationState;
  titleStatus: string;
  titleDescription: string;
};

function VerificationStep({
  title,
  status,
  description,
  state,
  progress,
}: VerificationStepProps) {
  const isCompleted = state === "completed";
  const isActive = state === "active";

  return (
    <div className="relative flex gap-4">
      <div className="relative z-10 flex shrink-0 flex-col items-center">
        <div
          className={[
            "flex h-4 w-4 items-center justify-center rounded-full",
            isCompleted
              ? "bg-[#00366c] ring-4 ring-[#00366c]/20"
              : isActive
                ? "animate-pulse bg-[#00366c] ring-4 ring-[#00366c]/20"
                : "bg-[#e0e3e6]",
          ].join(" ")}
        >
          {isCompleted && (
            <span className="material-symbols-outlined text-[12px] font-bold text-white">
              check
            </span>
          )}
        </div>

        {state !== "pending" && (
          <div className="mt-1 h-full min-h-[120px] w-0.5 bg-[#00366c]" />
        )}
      </div>

      <div
        className={[
          "mb-8 min-w-0 flex-1 rounded-[20px] p-4",
          isCompleted
            ? "border border-[#c2c6d2] bg-[#f2f4f7]"
            : isActive
              ? "border-2 border-[#00366c] bg-white shadow-md"
              : "border border-[#c2c6d2] bg-white opacity-60",
        ].join(" ")}
      >
        <div className="mb-1 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h4
            className={[
              "text-[14px] font-semibold leading-5",
              state === "pending"
                ? "text-[#424751]"
                : "text-[#00366c]",
            ].join(" ")}
          >
            {title}
          </h4>

          {isActive ? (
            <span className="w-fit rounded bg-[#0b4d91] px-2 py-0.5 text-[10px] font-bold uppercase text-[#99c0ff]">
              Active
            </span>
          ) : (
            <span
              className={[
                "text-[12px] font-semibold",
                isCompleted
                  ? "text-[#00366c]"
                  : "text-[#424751]",
              ].join(" ")}
            >
              {status}
            </span>
          )}
        </div>

        <p
          className={[
            "text-[14px] leading-6",
            isActive
              ? "text-[#191c1e]"
              : "text-[#424751]",
          ].join(" ")}
        >
          {description}
        </p>

        {isActive && typeof progress === "number" && (
          <div className="mt-3">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e0e3e6]">
              <div
                className="h-full rounded-full bg-[#00366c] transition-all duration-1000 ease-in-out"
                style={{ width: `${progress}%` }}
              />
            </div>

            <div className="mt-2 flex justify-between text-[11px] font-medium text-[#424751]">
              <span>Verification analysis</span>
              <span>{progress}%</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function VerificationTimeline({
  documentState,
  documentStatus,
  documentDescription,
  imageState,
  imageStatus,
  imageDescription,
  titleState,
  titleStatus,
  titleDescription,
}: VerificationTimelineProps) {
  const activeProgress =
    imageState === "active"
      ? 78
      : documentState === "active"
        ? 60
        : undefined;

  return (
    <section className="mb-10">
      <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="text-[24px] font-semibold leading-8 text-[#00366c]">
          Verification Status
        </h3>

        <span className="text-[12px] font-medium text-[#424751]">
          Live status
        </span>
      </div>

      <div>
        <VerificationStep
          title="Document Auth"
          status={documentStatus}
          description={documentDescription}
          state={documentState}
        />

        <VerificationStep
          title="Image Scan"
          status={imageStatus}
          description={imageDescription}
          state={imageState}
          progress={activeProgress}
        />

        <VerificationStep
          title="Title Search"
          status={titleStatus}
          description={titleDescription}
          state={titleState}
        />
      </div>
    </section>
  );
}
