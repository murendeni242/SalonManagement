import type { ReactNode } from "react";

const TONES = {
  green:  "bg-green-100 text-green-800",
  yellow: "bg-yellow-100 text-yellow-800",
  blue:   "bg-blue-100 text-blue-800",
  red:    "bg-red-100 text-red-800",
  orange: "bg-orange-100 text-orange-800",
  purple: "bg-purple-100 text-purple-800",
  gray:   "bg-gray-100 text-gray-700",
};

export type BadgeTone = keyof typeof TONES;

export default function Badge({ tone = "gray", children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span className={`inline-block text-xs px-2 py-1 rounded-full font-medium ${TONES[tone]}`}>
      {children}
    </span>
  );
}