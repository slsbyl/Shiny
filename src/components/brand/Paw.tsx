import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

/** The brand paw print (also used as the bullet in the shipping band and footer). */
const Paw = ({ className, title, style }: { className?: string; title?: string; style?: CSSProperties }) => (
  <svg
    viewBox="0 0 64 64"
    className={cn("h-4 w-4 fill-current", className)}
    style={style}
    role={title ? "img" : undefined}
    aria-hidden={title ? undefined : true}
  >
    {title && <title>{title}</title>}
    <path d="M32 33c-9 0-17 9.5-17 16.5 0 5 3.8 7.5 8.6 7.5 3.7 0 5.5-1.6 8.4-1.6s4.7 1.6 8.4 1.6c4.8 0 8.6-2.5 8.6-7.5C49 42.5 41 33 32 33Z" />
    <ellipse cx="14" cy="27" rx="5.2" ry="6.8" transform="rotate(-20 14 27)" />
    <ellipse cx="24.5" cy="16.5" rx="5.4" ry="7.4" transform="rotate(-6 24.5 16.5)" />
    <ellipse cx="39.5" cy="16.5" rx="5.4" ry="7.4" transform="rotate(6 39.5 16.5)" />
    <ellipse cx="50" cy="27" rx="5.2" ry="6.8" transform="rotate(20 50 27)" />
  </svg>
);

export default Paw;
