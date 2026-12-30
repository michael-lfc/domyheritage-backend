import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  X,
} from "lucide-react";

export interface PropertyGalleryImage {
  src: string;
  alt?: string;
}

interface PropertyGalleryProps {
  images?: PropertyGalleryImage[];
}

export default function PropertyGallery({
  images = [],
}: PropertyGalleryProps) {
  const validImages = images.filter(
    (image) =>
      typeof image.src === "string" &&
      image.src.trim().length > 0 &&
      /^https?:\/\//i.test(image.src.trim()),
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [failedImages, setFailedImages] = useState<string[]>([]);

  const visibleImages = validImages.filter(
    (image) => !failedImages.includes(image.src),
  );

  useEffect(() => {
    setActiveIndex(0);
    setLightboxOpen(false);
    setFailedImages([]);
  }, [images]);

  useEffect(() => {
    if (!lightboxOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setLightboxOpen(false);
      }

      if (event.key === "ArrowRight" && visibleImages.length > 1) {
        setActiveIndex((current) => (current + 1) % visibleImages.length);
      }

      if (event.key === "ArrowLeft" && visibleImages.length > 1) {
        setActiveIndex(
          (current) =>
            (current - 1 + visibleImages.length) % visibleImages.length,
        );
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [lightboxOpen, visibleImages.length]);

  useEffect(() => {
    if (activeIndex >= visibleImages.length) {
      setActiveIndex(Math.max(0, visibleImages.length - 1));
    }
  }, [activeIndex, visibleImages.length]);

  const activeImage = visibleImages[activeIndex];

  const handleImageError = (src: string) => {
    setFailedImages((current) =>
      current.includes(src) ? current : [...current, src],
    );
  };

  const showPrevious = () => {
    if (visibleImages.length < 2) return;

    setActiveIndex(
      (current) => (current - 1 + visibleImages.length) % visibleImages.length,
    );
  };

  const showNext = () => {
    if (visibleImages.length < 2) return;

    setActiveIndex((current) => (current + 1) % visibleImages.length);
  };

  if (visibleImages.length === 0) {
    return (
      <section
        aria-label="Property images"
        className="flex min-h-64 items-center justify-center rounded-3xl border border-slate-200 bg-slate-100 px-6 py-12 sm:min-h-80"
      >
        <div className="flex max-w-sm flex-col items-center text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-sm">
            <ImageIcon size={30} strokeWidth={1.5} />
          </div>

          <h2 className="mt-4 text-base font-semibold text-slate-700">
            No property images available
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            Images uploaded for this property will appear here when available.
          </p>
        </div>
      </section>
    );
  }

  return (
    <>
      <section
        aria-label="Property image gallery"
        className="grid h-[400px] grid-cols-1 gap-3 overflow-hidden rounded-3xl md:h-[600px] md:grid-cols-12"
      >
        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          className="group relative h-full min-h-0 overflow-hidden rounded-2xl bg-slate-100 text-left md:col-span-8"
          aria-label={`View image 1 of ${visibleImages.length}`}
        >
          <img
            src={activeImage.src}
            alt={activeImage.alt || "Property"}
            className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.02]"
            onError={() => handleImageError(activeImage.src)}
            loading="eager"
            decoding="async"
          />

          <span className="absolute bottom-4 left-4 rounded-full bg-black/65 px-3 py-2 text-xs font-semibold text-white backdrop-blur">
            View photos
          </span>
        </button>

        <div className="hidden min-h-0 grid-rows-2 gap-3 md:col-span-4 md:grid">
          {visibleImages.slice(1, 3).map((image, index) => (
            <button
              key={`${image.src}-${index}`}
              type="button"
              onClick={() => {
                setActiveIndex(index + 1);
                setLightboxOpen(true);
              }}
              className="group relative min-h-0 overflow-hidden rounded-2xl bg-slate-100 text-left"
              aria-label={`View image ${index + 2} of ${visibleImages.length}`}
            >
              <img
                src={image.src}
                alt={image.alt || `Property image ${index + 2}`}
                className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                onError={() => handleImageError(image.src)}
                loading="lazy"
                decoding="async"
              />

              {index === 1 && visibleImages.length > 3 && (
                <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-lg font-semibold text-white">
                  View {visibleImages.length} Photos
                </span>
              )}
            </button>
          ))}
        </div>
      </section>

      {lightboxOpen && activeImage && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label="Property photo viewer"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            aria-label="Close photo viewer"
          >
            <X size={22} />
          </button>

          <div className="absolute left-4 top-5 text-sm font-medium text-white/80">
            {activeIndex + 1} / {visibleImages.length}
          </div>

          <div
            className="flex h-full w-full items-center justify-center gap-3"
            onClick={(event) => event.stopPropagation()}
          >
            {visibleImages.length > 1 && (
              <button
                type="button"
                onClick={showPrevious}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                aria-label="Previous image"
              >
                <ChevronLeft size={25} />
              </button>
            )}

            <img
              key={activeImage.src}
              src={activeImage.src}
              alt={activeImage.alt || "Property"}
              className="max-h-[85vh] max-w-full rounded-lg object-contain"
              onError={() => handleImageError(activeImage.src)}
              decoding="async"
            />

            {visibleImages.length > 1 && (
              <button
                type="button"
                onClick={showNext}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                aria-label="Next image"
              >
                <ChevronRight size={25} />
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
