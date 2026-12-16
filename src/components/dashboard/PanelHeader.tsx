import type { ReactNode } from "react";

const PanelHeader = ({ title, note, action }: { title: string; note?: ReactNode; action?: ReactNode }) => (
  <div className="mb-6 flex flex-col gap-3 border-b border-ink/10 pb-5 sm:flex-row sm:items-end sm:justify-between">
    <div>
      <h2 className="eyebrow text-base tracking-[0.24em] text-ink">{title}</h2>
      {note && <p className="mt-1.5 font-serif text-base text-ink/60">{note}</p>}
    </div>
    {action}
  </div>
);

export default PanelHeader;
