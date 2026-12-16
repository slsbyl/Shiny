import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;
const base = { viewBox: "0 0 24 24", width: 22, height: 22, "aria-hidden": true } as const;

export const InstagramIcon = (props: IconProps) => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={1.8} {...props}>
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4.2" />
    <circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none" />
  </svg>
);

export const FacebookIcon = (props: IconProps) => (
  <svg {...base} fill="currentColor" {...props}>
    <path d="M13.5 21v-7.6h2.6l.4-3h-3V8.5c0-.9.3-1.5 1.6-1.5h1.6V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.9v3h2.6V21h3Z" />
  </svg>
);

export const TikTokIcon = (props: IconProps) => (
  <svg {...base} fill="currentColor" {...props}>
    <path d="M16.6 3c.3 2.2 1.6 3.6 3.9 3.8v2.6c-1.4.1-2.7-.3-3.9-1v6.2c0 3.6-2.6 5.9-5.7 5.9-3.3 0-5.6-2.5-5.4-5.7.2-3 2.8-5.2 6-4.8v2.7c-1.6-.4-3.2.6-3.3 2.2-.1 1.4 1 2.6 2.5 2.6 1.6 0 2.7-1.1 2.7-3.1V3h3.2Z" />
  </svg>
);
