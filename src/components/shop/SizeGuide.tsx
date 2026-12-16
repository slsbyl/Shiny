import { useState } from "react";
import { Ruler } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { SizeChart, SizeChartRow } from "@/types";

const COLUMNS: { key: keyof SizeChartRow; label: string }[] = [
  { key: "bust", label: "Bust" },
  { key: "waist", label: "Waist" },
  { key: "hips", label: "Hips" },
  { key: "length", label: "Length" },
];

/** "Size guide" link that opens this product's size chart, with the chosen size highlighted. */
const SizeGuide = ({ chart, selected }: { chart: SizeChart; selected?: string }) => {
  const [open, setOpen] = useState(false);
  const rows = chart.rows;
  // Hide columns the owner left empty for every size (for example, length).
  const columns = COLUMNS.filter(({ key }) => rows.some((row) => row[key]?.trim()));

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-testid="pd-size-guide"
        className="inline-flex min-h-[44px] items-center gap-1.5 font-display text-[0.62rem] uppercase tracking-[0.2em] text-ink/75 underline decoration-petal decoration-2 underline-offset-[5px] hover:text-rose"
      >
        <Ruler size={14} strokeWidth={1.5} /> Size guide
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg rounded-md bg-paper">
          <DialogHeader>
            <DialogTitle className="eyebrow text-base tracking-[0.24em]">Size guide</DialogTitle>
            <DialogDescription className="font-serif text-base">{chart.note || "Measurements in cm."}</DialogDescription>
          </DialogHeader>
          <div className="-mx-2 overflow-x-auto px-2">
            <table className="w-full border-collapse text-center font-body text-sm" data-testid="size-guide-table">
              <thead>
                <tr className="border-b border-ink/20">
                  <th scope="col" className="py-2.5 pr-3 text-left font-display text-[0.65rem] uppercase tracking-[0.18em]">Size</th>
                  {columns.map(({ label }) => (
                    <th key={label} scope="col" className="px-2 py-2.5 font-display text-[0.65rem] uppercase tracking-[0.18em]">
                      {label} <span className="normal-case tracking-normal text-ink/50">(cm)</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.size} className={cn("border-b border-ink/10", row.size === selected && "bg-blush/60 font-semibold")} aria-current={row.size === selected ? "true" : undefined}>
                    <th scope="row" className="py-2.5 pr-3 text-left font-display text-xs tracking-[0.1em]">{row.size}</th>
                    {columns.map(({ key }) => (
                      <td key={key} className="whitespace-nowrap px-2 py-2.5 text-ink/85">{row[key] || "—"}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default SizeGuide;
