import type { ReactNode } from "react";
import Paw from "@/components/brand/Paw";

/** Friendly empty / error state in the brand style. */
const StatusMessage = ({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) => (
  <div className="mx-auto max-w-md py-16 text-center">
    <Paw className="mx-auto h-10 w-10 animate-paw-bob text-petal" />
    <h2 className="eyebrow mt-5 text-base tracking-[0.24em] text-ink">{title}</h2>
    {children && <div className="mt-3 font-serif text-lg text-ink/75">{children}</div>}
    {action && <div className="mt-7">{action}</div>}
  </div>
);

export default StatusMessage;
