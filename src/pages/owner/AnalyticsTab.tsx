import { useState, type ReactNode } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from "recharts";
import PanelHeader from "@/components/dashboard/PanelHeader";
import { analyticsApi, type Analytics, type AnalyticsRange, type AnalyticsTotals } from "@/api/analytics";
import { queryKeys } from "@/hooks/useCatalog";
import { getErrorMessage } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Order, Product } from "@/types";
import InsightsTab from "./InsightsTab";

/* Series colours, checked with the palette validator against the page surface (#fffbfa):
   both inside the lightness band, ≥3:1 contrast, and distinct for colour-blind readers (ΔE 14). */
const REVENUE = "#d4567a";
const PROFIT = "#5a55b8";
const GRID = "#efe4e5";
const AXIS_TEXT = "#7a6a6e";
/** In rem so the axes scale with the rest of the page on phones. */
const TICK = { fill: AXIS_TEXT, fontSize: "0.6875rem" };

const RANGES: { id: AnalyticsRange; label: string; previous: string }[] = [
  { id: "7d", label: "7 days", previous: "previous 7 days" },
  { id: "30d", label: "30 days", previous: "previous 30 days" },
  { id: "90d", label: "90 days", previous: "previous 90 days" },
  { id: "12m", label: "12 months", previous: "previous year" },
  { id: "all", label: "All time", previous: "" },
];

const number = (value: number) => value.toLocaleString("en-US");
/** Axis ticks in one style per axis: all in full below 10,000, all compact (3.5K, 14K) once the axis reaches it. */
const axisFormat = (max: number) => (value: number) => (max >= 10_000 && value !== 0 ? `${Number((value / 1000).toFixed(1))}K` : number(value));

const bucketLabel = (iso: string, bucket: Analytics["bucket"], long = false) => {
  const date = new Date(`${iso}T00:00:00Z`);
  if (bucket === "month") return date.toLocaleDateString("en-GB", { month: long ? "long" : "short", year: long ? "numeric" : "2-digit", timeZone: "UTC" });
  const day = date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  return long && bucket === "week" ? `Week of ${day}` : day;
};

/** Change against the previous period. Up is good for every figure shown here. */
const Delta = ({ current, previous, period }: { current: number; previous?: number; period: string }) => {
  if (previous === undefined || !period) return null;
  if (previous === 0) return <p className="mt-2 font-body text-[0.7rem] text-ink/50">Nothing in {period}</p>;
  const change = Math.round(((current - previous) / Math.abs(previous)) * 100);
  const Icon = change > 0 ? ArrowUpRight : change < 0 ? ArrowDownRight : Minus;
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-1 font-body text-[0.7rem] text-ink/60" data-testid="analytics-delta">
      <span className={cn("inline-flex items-center gap-0.5 font-bold", change > 0 ? "text-emerald-700" : change < 0 ? "text-destructive" : "text-ink/60")}>
        <Icon size={13} aria-hidden />
        {change > 0 ? "+" : ""}
        {change}%
      </span>
      vs {period}
    </p>
  );
};

const Tile = ({ label, value, children, testId }: { label: string; value: string; children?: ReactNode; testId: string }) => (
  <div className="border border-ink/10 bg-white/70 p-4" data-testid={testId}>
    <p className="font-body text-xs text-ink/60">{label}</p>
    <p className="mt-1.5 font-body text-2xl font-bold text-ink">{value}</p>
    {children}
  </div>
);

const ChartTooltip = ({ active, payload, label, bucket }: TooltipProps<number, string> & { bucket: Analytics["bucket"] }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-[10rem] border border-ink/10 bg-white px-3 py-2 font-body text-xs shadow-md">
      <p className="mb-1.5 font-bold text-ink">{bucketLabel(String(label), bucket, true)}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey as string} className="flex items-center justify-between gap-4 text-ink/75">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: entry.color }} aria-hidden />
            {entry.name}
          </span>
          <span className="font-bold tabular-nums text-ink">{entry.dataKey === "orders" ? number(Number(entry.value)) : formatPrice(Number(entry.value))}</span>
        </p>
      ))}
    </div>
  );
};

/** Ranked horizontal bars drawn in HTML: one hue, value printed at the tip, so nothing hides behind hover. */
const RankedBars = ({ rows, testId }: { rows: { label: string; value: number; text: string; note?: string }[]; testId: string }) => {
  const max = Math.max(...rows.map((row) => row.value), 1);
  if (!rows.length) return <p className="font-serif text-base text-ink/55">No orders in this period.</p>;
  return (
    <ul className="space-y-3" data-testid={testId}>
      {rows.map((row) => (
        <li key={row.label} title={`${row.label}: ${row.text}${row.note ? ` · ${row.note}` : ""}`}>
          <div className="mb-1 flex items-baseline justify-between gap-3 font-body text-xs">
            <span className="truncate text-ink">{row.label}</span>
            <span className="shrink-0 tabular-nums text-ink/70">
              {row.text}
              {row.note && <span className="ml-1.5 text-ink/45">{row.note}</span>}
            </span>
          </div>
          <div className="h-2 w-full bg-ink/[0.05]">
            <div className="h-full rounded-r" style={{ width: `${Math.max((row.value / max) * 100, 1.5)}%`, background: REVENUE }} />
          </div>
        </li>
      ))}
    </ul>
  );
};

const Card = ({ title, note, children, className }: { title: string; note?: string; children: ReactNode; className?: string }) => (
  <section className={cn("border border-ink/10 bg-white/70 p-5", className)}>
    <h3 className="font-body text-sm font-bold text-ink">{title}</h3>
    {note && <p className="mt-0.5 font-body text-xs text-ink/55">{note}</p>}
    <div className="mt-4">{children}</div>
  </section>
);

const ProfitHero = ({ totals, previous, period }: { totals: AnalyticsTotals; previous?: AnalyticsTotals; period: string }) => (
  <div className="flex flex-col justify-between border border-ink/10 bg-white/70 p-5" data-testid="analytics-profit">
    <div>
      <p className="font-body text-sm text-ink/65">Profit</p>
      <p className={cn("mt-1 font-body text-[3rem] font-bold leading-none", totals.profit < 0 ? "text-destructive" : "text-ink")} data-testid="analytics-profit-value">
        {formatPrice(totals.profit)}
      </p>
      <Delta current={totals.profit} previous={previous?.profit} period={period} />
    </div>
    <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-ink/10 pt-4 font-body text-xs">
      <div>
        <dt className="text-ink/55">Product sales</dt>
        <dd className="mt-0.5 font-bold text-ink">{formatPrice(totals.productSales)}</dd>
      </div>
      <div>
        <dt className="text-ink/55">Cost of pieces</dt>
        <dd className="mt-0.5 font-bold text-ink">− {formatPrice(totals.cost)}</dd>
      </div>
      <div>
        <dt className="text-ink/55">Margin</dt>
        <dd className="mt-0.5 font-bold text-ink" data-testid="analytics-margin">{Math.round(totals.margin)}%</dd>
      </div>
    </dl>
    <p className="mt-3 font-body text-[0.7rem] leading-relaxed text-ink/50">
      Sales minus what the pieces cost you. Shipping fees ({formatPrice(totals.shipping)}) go to the courier and cancelled orders are left out.
    </p>
  </div>
);

const AnalyticsTab = ({ orders, products }: { orders: Order[]; products: Product[] }) => {
  const [range, setRange] = useState<AnalyticsRange>("30d");
  const query = useQuery({
    queryKey: queryKeys.analytics(range),
    queryFn: () => analyticsApi.get(range),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
  const data = query.data;
  const period = RANGES.find((r) => r.id === range)?.previous ?? "";
  const previous = data?.previous ?? undefined;

  return (
    <div className="space-y-6">
      <div className="panel p-5 md:p-7">
        <PanelHeader
          title="Analytics"
          note="Sales and profit from your orders. Cancelled orders are never counted."
          action={
            <div className="flex border border-ink/15" role="group" aria-label="Time range">
              {RANGES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={range === r.id}
                  data-testid={`analytics-range-${r.id}`}
                  onClick={() => setRange(r.id)}
                  className={cn(
                    "whitespace-nowrap px-3 py-2 font-body text-xs transition-colors",
                    range === r.id ? "bg-ink text-white" : "text-ink/65 hover:bg-blush/50 hover:text-ink",
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
          }
        />

        {query.isError && !data ? (
          <p className="font-serif text-base text-destructive">Couldn't load the numbers: {getErrorMessage(query.error)}</p>
        ) : !data ? (
          <div className="grid h-64 place-items-center font-serif text-base text-ink/50">Crunching the numbers…</div>
        ) : (
          <div className={cn("space-y-5 transition-opacity", query.isFetching && query.isPlaceholderData && "opacity-60")} data-testid="analytics-body">
            {data.missingCost.length > 0 && (
              <div className="flex gap-3 border border-amber-200 bg-amber-50 p-4 font-body text-xs text-amber-900" role="note" data-testid="analytics-missing-cost">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />
                <p>
                  <strong>Profit only covers {Math.floor(data.totals.costCoverage)}% of sales.</strong> Add the cost per piece in Products for:{" "}
                  {data.missingCost.map((p) => p.name).join(", ")}.
                </p>
              </div>
            )}

            <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
              <ProfitHero totals={data.totals} previous={previous} period={period} />
              <div className="grid grid-cols-2 gap-4">
                <Tile label="Revenue" value={formatPrice(data.totals.revenue)} testId="analytics-revenue">
                  <Delta current={data.totals.revenue} previous={previous?.revenue} period={period} />
                </Tile>
                <Tile label="Orders" value={number(data.totals.orders)} testId="analytics-orders">
                  <Delta current={data.totals.orders} previous={previous?.orders} period={period} />
                </Tile>
                <Tile label="Average order" value={formatPrice(Math.round(data.totals.averageOrder))} testId="analytics-average">
                  <Delta current={data.totals.averageOrder} previous={previous?.averageOrder} period={period} />
                </Tile>
                <Tile label="Pieces sold" value={number(data.totals.itemsSold)} testId="analytics-items">
                  <p className="mt-2 font-body text-[0.7rem] text-ink/50">{number(data.totals.cancelled)} order(s) cancelled</p>
                </Tile>
              </div>
            </div>

            <Card title="Revenue and profit" note={`Per ${data.bucket}, in EGP`}>
              <div className="mb-3 flex gap-5 font-body text-xs text-ink/70" aria-hidden>
                <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{ background: REVENUE }} /> Revenue</span>
                <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{ background: PROFIT }} /> Profit</span>
              </div>
              <div className="h-[17rem]" data-testid="analytics-trend-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                    <CartesianGrid stroke={GRID} vertical={false} />
                    <XAxis
                      dataKey="date"
                      tickFormatter={(v) => bucketLabel(String(v), data.bucket)}
                      tick={TICK}
                      tickLine={false}
                      axisLine={{ stroke: GRID }}
                      minTickGap={24}
                    />
                    <YAxis tickFormatter={axisFormat(Math.max(...data.series.map((p) => p.revenue), 0))} tick={TICK} tickLine={false} axisLine={false} width={48} />
                    <Tooltip content={<ChartTooltip bucket={data.bucket} />} cursor={{ stroke: AXIS_TEXT, strokeWidth: 1 }} />
                    <Area type="linear" dataKey="revenue" name="Revenue" stroke={REVENUE} strokeWidth={2} fill={REVENUE} fillOpacity={0.1} activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} />
                    <Area type="linear" dataKey="profit" name="Profit" stroke={PROFIT} strokeWidth={2} fill={PROFIT} fillOpacity={0.1} activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <details className="mt-3 font-body text-xs text-ink/70">
                <summary className="cursor-pointer select-none text-ink/60 hover:text-ink">View as table</summary>
                <div className="mt-2 max-h-64 overflow-y-auto">
                  <table className="w-full text-left tabular-nums">
                    <thead>
                      <tr className="border-b border-ink/10 text-ink/55">
                        <th className="py-1.5 font-normal">{data.bucket === "month" ? "Month" : data.bucket === "week" ? "Week" : "Day"}</th>
                        <th className="py-1.5 text-right font-normal">Orders</th>
                        <th className="py-1.5 text-right font-normal">Revenue</th>
                        <th className="py-1.5 text-right font-normal">Profit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.series.map((point) => (
                        <tr key={point.date} className="border-b border-ink/5">
                          <td className="py-1.5">{bucketLabel(point.date, data.bucket, true)}</td>
                          <td className="py-1.5 text-right">{point.orders}</td>
                          <td className="py-1.5 text-right">{formatPrice(point.revenue)}</td>
                          <td className="py-1.5 text-right">{formatPrice(point.profit)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </Card>

            <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
              <Card title="Best-selling pieces" note="By sales in this period">
                {data.topProducts.length ? (
                  <table className="w-full text-left font-body text-xs" data-testid="analytics-top-products">
                    <thead>
                      <tr className="border-b border-ink/10 text-ink/55">
                        <th className="py-2 pr-2 font-normal">Piece</th>
                        <th className="py-2 pr-2 text-right font-normal">Sold</th>
                        <th className="py-2 pr-2 text-right font-normal">Sales</th>
                        <th className="py-2 text-right font-normal">Profit</th>
                      </tr>
                    </thead>
                    <tbody className="tabular-nums">
                      {data.topProducts.map((row) => (
                        <tr key={row.productId ?? row.name} className="border-b border-ink/5">
                          <td className="py-2.5 pr-2 text-ink">{row.name}</td>
                          <td className="py-2.5 pr-2 text-right text-ink/75">{row.quantity}</td>
                          <td className="py-2.5 pr-2 text-right text-ink/75">{formatPrice(row.revenue)}</td>
                          <td className="py-2.5 text-right font-bold text-ink">{row.costKnown ? formatPrice(row.profit) : <span className="font-normal text-amber-700">Add cost</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="font-serif text-base text-ink/55">No sales in this period.</p>
                )}
              </Card>

              <Card title="Orders by status" note="Every order placed in this period">
                <RankedBars testId="analytics-status" rows={data.byStatus.map((s) => ({ label: s.status, value: s.count, text: number(s.count) }))} />
              </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card title="Orders per period" note={`Per ${data.bucket}`}>
                <div className="h-48" data-testid="analytics-orders-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                      <CartesianGrid stroke={GRID} vertical={false} />
                      <XAxis dataKey="date" tickFormatter={(v) => bucketLabel(String(v), data.bucket)} tick={TICK} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={24} />
                      <YAxis allowDecimals={false} tick={TICK} tickLine={false} axisLine={false} width={32} />
                      <Tooltip content={<ChartTooltip bucket={data.bucket} />} cursor={{ fill: "rgba(46,26,31,0.05)" }} />
                      <Bar dataKey="orders" name="Orders" fill={REVENUE} maxBarSize={24} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card title="Top governorates" note="By revenue in this period">
                <RankedBars
                  testId="analytics-governorates"
                  rows={data.byGovernorate.map((g) => ({ label: g.governorate, value: g.revenue, text: formatPrice(g.revenue), note: `${g.orders} order(s)` }))}
                />
              </Card>
            </div>
          </div>
        )}
      </div>

      <InsightsTab orders={orders} products={products} />
    </div>
  );
};

export default AnalyticsTab;
