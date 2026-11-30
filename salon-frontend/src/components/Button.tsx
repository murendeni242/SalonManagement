import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "danger" | "dangerOutline" | "ghost";
type Size = "sm" | "md";

const VARIANTS: Record<Variant, string> = {
  primary:       "bg-brand-600 text-white hover:bg-brand-700 focus-visible:ring-brand-500",
  secondary:     "bg-white text-gray-700 border border-gray-300 hover:bg-gray-50 focus-visible:ring-gray-400",
  danger:        "bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500",
  dangerOutline: "bg-white text-red-600 border border-red-300 hover:bg-red-50 focus-visible:ring-red-400",
  ghost:         "text-gray-600 hover:bg-gray-100 focus-visible:ring-gray-400",
};

const SIZES: Record<Size, string> = {
  sm: "px-3 py-1.5 text-xs",
  md: "px-4 py-2 text-sm",
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export default function Button({
  variant = "primary", size = "md", className = "", type = "button", ...rest
}: Props) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors
        focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1
        disabled:opacity-50 disabled:cursor-not-allowed
        ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...rest}
    />
  );
}