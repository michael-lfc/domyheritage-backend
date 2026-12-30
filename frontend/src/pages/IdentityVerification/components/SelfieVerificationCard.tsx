import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Video,
  XCircle,
} from "lucide-react";

interface SelfieVerificationCardProps {
  onCaptured: (image: Blob) => void | Promise<void>;
  busy?: boolean;
}

export default function SelfieVerificationCard({
  onCaptured,
  busy = false,
}: SelfieVerificationCardProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const [cameraError, setCameraError] = useState("");
  const [cameraReady, setCameraReady] = useState(false);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setCameraReady(false);
  }, []);

  const clearPreview = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }

    setPreviewUrl("");
    setPhoto(null);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError("");
    stopCamera();

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Camera access is unavailable in this browser. Open this page over HTTPS or use the file-upload option if provided."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setCameraReady(true);
    } catch {
      stopCamera();
      setCameraError(
        "Camera access was denied or is unavailable. Allow camera permission and try again."
      );
    }
  }, [stopCamera]);

  useEffect(() => {
    void startCamera();

    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());

      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, [startCamera]);

  const capturePhoto = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!video || !canvas || !video.videoWidth || !video.videoHeight) {
      setCameraError("The camera is not ready. Please try again.");
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext("2d");

    if (!context) {
      setCameraError("Could not capture the image. Please try again.");
      return;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraError("Could not create the selfie image. Please try again.");
          return;
        }

        if (previewUrlRef.current) {
          URL.revokeObjectURL(previewUrlRef.current);
        }

        const url = URL.createObjectURL(blob);
        previewUrlRef.current = url;

        setPhoto(blob);
        setPreviewUrl(url);
        setCameraError("");
        stopCamera();
      },
      "image/jpeg",
      0.92
    );
  }, [stopCamera]);

  const retakePhoto = useCallback(async () => {
    clearPreview();
    await startCamera();
  }, [clearPreview, startCamera]);

  const submitPhoto = useCallback(async () => {
    if (!photo || busy || submitting) return;

    setSubmitting(true);
    setCameraError("");

    try {
      await onCaptured(photo);
    } catch {
      setCameraError(
        "The selfie could not be submitted. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }, [busy, onCaptured, photo, submitting]);

  const isBusy = busy || submitting;

  return (
    <section className="w-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div className="mb-5 flex items-start gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
          <ShieldCheck size={25} />
        </div>

        <div>
          <h3 className="text-lg font-bold text-slate-900">
            Selfie verification
          </h3>
          <p className="mt-1 text-sm leading-6 text-slate-500">
            Capture a clear photo of your face. Your selfie will be submitted
            as part of your identity verification.
          </p>
        </div>
      </div>

      <div className="relative mx-auto aspect-[4/3] w-full max-w-lg overflow-hidden rounded-2xl bg-slate-950">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt="Captured verification selfie preview"
            className="h-full w-full object-contain"
          />
        ) : (
          <>
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="h-full w-full object-cover"
            />

            {!cameraReady && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-5 text-center text-white">
                <Camera size={36} />
                <p className="text-sm">
                  {cameraError || "Connecting to your camera…"}
                </p>

                {!cameraError && (
                  <LoaderCircle className="animate-spin" size={22} />
                )}
              </div>
            )}

            {cameraReady && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="h-56 w-44 rounded-[50%] border-2 border-white/80 shadow-[0_0_0_999px_rgba(0,0,0,0.15)] sm:h-64 sm:w-52" />
              </div>
            )}
          </>
        )}
      </div>

      <canvas ref={canvasRef} className="hidden" />

      {cameraError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          <XCircle className="mt-0.5 shrink-0" size={18} />
          <span>{cameraError}</span>
        </div>
      )}

      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        {!previewUrl ? (
          <>
            <button
              type="button"
              onClick={capturePhoto}
              disabled={!cameraReady || isBusy}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 font-semibold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Camera size={19} />
              Capture selfie
            </button>

            <button
              type="button"
              onClick={() => void startCamera()}
              disabled={isBusy}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw size={17} />
              Restart camera
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => void submitPhoto()}
              disabled={isBusy || !photo}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 font-semibold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isBusy ? (
                <LoaderCircle size={19} className="animate-spin" />
              ) : (
                <CheckCircle2 size={19} />
              )}
              {isBusy ? "Submitting selfie…" : "Submit selfie"}
            </button>

            <button
              type="button"
              onClick={() => void retakePhoto()}
              disabled={isBusy}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw size={17} />
              Retake
            </button>
          </>
        )}
      </div>

      <div className="mt-4 flex items-start gap-2 text-xs leading-5 text-slate-500">
        <Video size={16} className="mt-0.5 shrink-0" />
        <p>
          Use a well-lit area, face the camera directly, and remove anything
          covering your face. The captured photo is sent to the verification
          API; a local preview alone does not complete verification.
        </p>
      </div>
    </section>
  );
}
