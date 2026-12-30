import type { ImgHTMLAttributes } from "react";

export type ImageFit =
  | "cover"
  | "contain"
  | "fill"
  | "none"
  | "scale-down";

export interface ImageProps
  extends ImgHTMLAttributes<HTMLImageElement> {
  rounded?: boolean;

  fit?: ImageFit;

  fallbackSrc?: string;
}
