import {
  Box,
  Check,
  Image as ImageIcon,
  PlayCircle,
  Star,
  Trash2,
} from "lucide-react";
import type { MediaAsset } from "../types";

interface AssetCardProps {
  asset: MediaAsset;
  onDelete: (id: string) => void;
  onSetHero: (id: string) => void;
}

export default function AssetCard({
  asset,
  onDelete,
  onSetHero,
}: AssetCardProps) {
  const isImage = asset.type === "image";
  const isVideo = asset.type === "video";
  const is3D = asset.type === "3d";

  return (
    <div
      className={[
        "group relative aspect-square overflow-hidden rounded-xl border-2",
        asset.isHero
          ? "border-[#00366c]"
          : "border-[#c2c6d2]",
      ].join(" ")}
    >
      {isImage && asset.url ? (
        <img
          src={asset.url}
          alt={asset.name}
          className="h-full w-full object-cover"
        />
      ) : (
        <div
          className={[
            "flex h-full w-full flex-col items-center justify-center",
            is3D ? "bg-[#00366c]/5" : "bg-[#e0e3e6]",
          ].join(" ")}
        >
          {isVideo && (
            <PlayCircle
              size={44}
              className="text-[#424751]"
            />
          )}

          {is3D && (
            <Box
              size={40}
              className="text-[#00366c]"
            />
          )}

          {isVideo && asset.duration && (
            <span className="absolute bottom-2 right-2 rounded bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white">
              {asset.duration}
            </span>
          )}

          {is3D && (
            <span className="mt-2 text-[10px] font-bold tracking-wide text-[#00366c]">
              3D TOUR
            </span>
          )}
        </div>
      )}

      {asset.isHero && (
        <div className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-[#00366c] px-2 py-1 text-[10px] font-bold text-white">
          <Star size={10} fill="currentColor" />
          HERO
        </div>
      )}

      <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/60 opacity-0 transition-opacity group-hover:opacity-100">
        {!asset.isHero && isImage && (
          <button
            type="button"
            onClick={() => onSetHero(asset.id)}
            className="flex items-center gap-1 rounded-full bg-white px-3 py-2 text-xs font-bold text-[#00366c]"
          >
            <Check size={14} />
            Set Hero
          </button>
        )}

        <button
          type="button"
          aria-label={`Delete ${asset.name}`}
          onClick={() => onDelete(asset.id)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-red-600"
        >
          <Trash2 size={16} />
        </button>
      </div>

      <div className="absolute bottom-2 left-2 max-w-[75%] truncate rounded bg-black/50 px-2 py-1 text-[10px] font-medium text-white">
        {asset.name}
      </div>

      {isImage && asset.isHero && (
        <div className="absolute right-2 top-2 rounded-full bg-white/90 p-1 text-[#00366c]">
          <ImageIcon size={12} />
        </div>
      )}
    </div>
  );
}
