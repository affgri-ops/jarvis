import type { SVGProps } from "react";

export type IconName =
  | "console"
  | "skills"
  | "memory"
  | "settings"
  | "build"
  | "mic"
  | "send"
  | "spark"
  | "close"
  | "plus"
  | "trash"
  | "pin"
  | "download"
  | "check"
  | "refresh"
  | "bolt"
  | "shield"
  | "globe";

const PATHS: Record<IconName, string> = {
  console: "M4 5h16v14H4z M8 9l3 3-3 3 M13 15h4",
  skills: "M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z",
  memory: "M12 4a4 4 0 0 0-4 4 3 3 0 0 0-1 5.8V17h10v-3.2A3 3 0 0 0 16 8a4 4 0 0 0-4-4z M12 4v13",
  settings: "M4 7h10 M18 7h2 M4 17h4 M12 17h8 M16 4v6 M8 14v6",
  build: "M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z M4 7.5l8 4.5 8-4.5 M12 12v9",
  mic: "M12 4a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V7a3 3 0 0 1 3-3z M5 11a7 7 0 0 0 14 0 M12 18v3 M9 21h6",
  send: "M4 12l16-8-6 16-2.5-6.5L4 12z",
  spark: "M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4L12 3z",
  close: "M6 6l12 12 M18 6L6 18",
  plus: "M12 5v14 M5 12h14",
  trash: "M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v6 M14 11v6",
  pin: "M9 3h6l-1 6 3 3v2H7v-2l3-3-1-6z M12 14v7",
  download: "M12 4v11 M8 11l4 4 4-4 M5 20h14",
  check: "M5 13l4 4L19 7",
  refresh: "M20 12a8 8 0 1 1-2.3-5.6 M20 4v4h-4",
  bolt: "M13 3L5 14h5l-1 7 8-11h-5l1-7z",
  shield: "M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z",
  globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M3 12h18 M12 3c2.5 2.6 2.5 15.4 0 18 M12 3c-2.5 2.6-2.5 15.4 0 18",
};

type IconProps = SVGProps<SVGSVGElement> & { name: IconName; size?: number };

export function Icon({ name, size = 20, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
