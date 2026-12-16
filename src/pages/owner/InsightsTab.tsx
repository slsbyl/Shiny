import { useMemo, type ReactNode } from "react";
import { AlertTriangle, Crown, Palette, TrendingUp } from "lucide-react";
import PanelHeader from "@/components/dashboard/PanelHeader";
import { computeInsights } from "@/lib/insights";
import { colorLabel, formatPrice } from "@/lib/format";
import type { Order, Product } from "@/types";

const Card = ({ icon, title, value, note, warn }: { icon: ReactNode; title: string; value: string; note: string; warn?: boolean }) => (
  <div className={`border bg-white/70 p-5 ${warn ? "border-destructive/30" : "border-ink/10"}`}>
    <div className={`mb-4 grid h-10 w-10 place-items-center rounded-full ${warn ? "bg-destructive/10 text-destructive" : "bg-blush"}`}>{icon}</div>
    <p className="font-serif text-2xl font-semibold leading-tight">{value}</p>
    <p className="eyebrow mt-2 text-[0.55rem] tracking-[0.2em] text-ink/60">{title}</p>
    <p className="mt-3 border-t border-ink/10 pt-3 font-serif text-sm text-ink/65">{note}</p>
  </div>
);

const InsightsTab = ({ orders, products }: { orders: Order[]; products: Product[] }) => {
  const insights = useMemo(() => computeInsights(orders, products), [orders, products]);
  const risk = insights.atRisk[0];

  return (
    <div className="panel p-5 md:p-7">
      <PanelHeader title="Forecasts" note="Calculated from your own sales — every number is traceable to your orders." />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card
          icon={<TrendingUp size={18} />}
          title="Next month's revenue"
          value={insights.monthsOfData ? formatPrice(insights.revenueForecast) : "Not enough data"}
          note={insights.monthsOfData ? `Average of the last ${insights.monthsOfData} month(s) with sales, plus 5% growth.` : "Forecasts appear once orders come in."}
        />
        <Card
          icon={<Crown size={18} />}
          title="Top seller"
          value={insights.topProduct?.name ?? "—"}
          note={insights.topProduct ? `${insights.topProduct.soldCount} sold so far. Keep it in stock.` : "No sales recorded yet."}
        />
        <Card
          icon={<Palette size={18} />}
          title="Most wanted colour & size"
          value={[insights.topColor && colorLabel(insights.topColor.value), insights.topSize?.value].filter(Boolean).join(" · ") || "—"}
          note={
            insights.topColor || insights.topSize
              ? `${insights.topColor ? `${insights.topColor.share}% of pieces in this colour` : ""}${insights.topColor && insights.topSize ? ", " : ""}${insights.topSize ? `${insights.topSize.share}% in this size` : ""}. Stock up on it.`
              : "Not enough orders yet."
          }
        />
        <Card
          icon={<AlertTriangle size={18} />}
          warn={Boolean(risk)}
          title="Stock risk"
          value={risk ? `${risk.name} — ${risk.stock} left` : "All good"}
          note={risk ? "Selling fast with low stock. Consider restocking now." : "No fast-selling piece is running low."}
        />
      </div>
    </div>
  );
};

export default InsightsTab;
