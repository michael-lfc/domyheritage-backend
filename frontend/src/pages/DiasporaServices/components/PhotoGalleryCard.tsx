import React from "react";

interface PhotoGalleryCardProps {
  image: string;
  count: number;
  onClick?: () => void;
}

const PhotoGalleryCard: React.FC<PhotoGalleryCardProps> = ({
  image,
  count,
  onClick,
}) => {
  return (
    <div className="grid grid-cols-2 gap-3">
      <button
        type="button"
        onClick={onClick}
        className="group relative h-40 overflow-hidden rounded-2xl border border-[#c2c6d2] text-left"
      >
        <img
          src={image}
          alt="Property interior finishing"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-black/20 transition group-hover:bg-black/5" />
        <span className="absolute bottom-3 left-3 text-[10px] font-bold uppercase tracking-widest text-white">
          Finishing
        </span>
      </button>

      <button
        type="button"
        onClick={onClick}
        className="flex h-40 flex-col items-center justify-center rounded-2xl border border-[#c2c6d2] bg-[#00366c] p-4 text-white transition hover:bg-[#0b4d91]"
      >
        <span className="material-symbols-outlined mb-2 text-4xl">
          photo_library
        </span>
        <span className="text-sm font-semibold">+{count} Photos</span>
        <span className="mt-1 text-[10px] opacity-70">Updated Today</span>
      </button>
    </div>
  );
};

export default PhotoGalleryCard;
