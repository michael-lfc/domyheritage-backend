import { useState } from "react";
import type { ImageProps } from "./Image.types";
import { fitStyles } from "./Image.styles";

export default function Image({
  src,
  alt,
  rounded = false,
  fit = "cover",
  fallbackSrc = "/images/placeholder.png",
  className = "",
  ...props
}: ImageProps) {
  const [imageSrc, setImageSrc] = useState(src);

  return (
    <img
      src={imageSrc}
      alt={alt}
      loading="lazy"
      className={`
        ${fitStyles[fit]}
        ${rounded ? "rounded-xl" : ""}
        ${className}
      `}
      onError={() => setImageSrc(fallbackSrc)}
      {...props}
    />
  );
}
