import { logoSizes } from "./Logo.styles";
import type { LogoProps } from "./Logo.types";

export default function Logo({
  src = "https://lh3.googleusercontent.com/aida-public/AB6AXuCodf09q-_GaOTV77IlwqUmKQUF2BLa-nxmH5ZYVn02YG8hewvPjXjU8ki-Ya9Ly_MhNdhIWiYOeKIZkrwQQRm98cXGXhyjnu_xnqXhmY5whL_vrUdJ6DHDz_Fcx2b_ZWmE9BxinaBkxGcNAF9hopKRof5WI6JMbyI7oCTVxix9zFaoGYdU-oQpz1E_EM1UcvyIh3CKL1ldwscisElmpck5txYL-zZECMBILA-sU9oI-h4Q0l2kj_-HONFba3jrOUaNpKcP-MSKyvs",
  alt = "DomyHeritage",
  text = "DomyHeritage",
  size = "md",
  href = "/",
  className = "",
  ...props
}: LogoProps) {
  return (
    <a
      href={href}
      className={`flex items-center gap-3 ${className}`}
      {...props}
    >
      <img
        src={src}
        alt={alt}
        className={`${logoSizes[size]} w-auto object-contain`}
      />

      <span className="hidden sm:block text-xl font-bold text-blue-900 tracking-tight">
        {text}
      </span>
    </a>
  );
}
