import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import PageHeading from "@/components/layout/PageHeading";
import ProductGrid, { ProductGridSkeleton } from "@/components/shop/ProductGrid";
import StatusMessage from "@/components/shop/StatusMessage";
import { useProducts } from "@/hooks/useCatalog";
import { filterProducts, normalise } from "@/lib/catalog";
import { cn } from "@/lib/utils";

type Filter = "new" | "sale" | "best";
type Sort = "newest" | "price-asc" | "price-desc";

const FILTER_TITLES: Record<Filter, { title: string; subtitle: string }> = {
  new: { title: "New In", subtitle: "Fresh pieces for a brighter you" },
  sale: { title: "Sale", subtitle: "Timeless pieces, softer prices" },
  best: { title: "Best Sellers", subtitle: "The pieces everyone loves" },
};

const SORTS: { value: Sort; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
];

const Shop = () => {
  const [params, setParams] = useSearchParams();
  const { data: products = [], isLoading, isError, refetch } = useProducts();

  const category = params.get("category") ?? "";
  const filter = (params.get("filter") ?? "") as Filter | "";
  const query = (params.get("q") ?? "").slice(0, 80);
  const sort = (params.get("sort") ?? "newest") as Sort;

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category).filter((c): c is string => Boolean(c)))).sort(),
    [products],
  );
  const visible = useMemo(() => filterProducts(products, { category, filter, query, sort }), [products, category, filter, query, sort]);

  const heading = query
    ? { title: "Search", subtitle: `Results for “${query}”` }
    : filter && FILTER_TITLES[filter]
      ? FILTER_TITLES[filter]
      : category
        ? { title: categories.find((c) => normalise(c) === normalise(category)) ?? category, subtitle: "Feminine styles for a brighter you" }
        : { title: "Shop All", subtitle: "Feminine styles for a brighter you" };

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    setParams(next, { replace: true });
  };

  const chip = (active: boolean) =>
    cn(
      "relative whitespace-nowrap px-4 py-2 font-display text-[0.68rem] uppercase tracking-[0.24em] transition-colors",
      active ? "text-ink" : "text-ink/60 hover:text-ink",
    );

  return (
    <>
      <PageHeading title={heading.title} subtitle={heading.subtitle} />

      <section className="mx-auto max-w-[1010px] px-5 pb-16 pt-8 md:px-6">
        <div className="flex flex-col gap-4 border-b border-ink/10 pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="scrollbar-hide -mx-2 flex overflow-x-auto" role="tablist" aria-label="Categories">
            {[{ label: "All", value: "" }, ...categories.map((c) => ({ label: c, value: c.toLowerCase() }))].map((item) => {
              const active = normalise(category) === item.value && !filter;
              return (
                <button
                  key={item.label}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={chip(active)}
                  data-testid={`shop-category-${item.value || "all"}`}
                  onClick={() => update({ category: item.value || null, filter: null })}
                >
                  {item.label}
                  {active && <motion.span layoutId="shop-chip" className="absolute inset-x-3 -bottom-[1px] h-px bg-ink" />}
                </button>
              );
            })}
            {(["new", "sale", "best"] as Filter[]).map((value) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={filter === value}
                className={chip(filter === value)}
                data-testid={`shop-filter-${value}`}
                onClick={() => update({ filter: filter === value ? null : value, category: null })}
              >
                {FILTER_TITLES[value].title}
                {filter === value && <motion.span layoutId="shop-chip" className="absolute inset-x-3 -bottom-[1px] h-px bg-ink" />}
              </button>
            ))}
          </div>

          <label className="flex shrink-0 items-center gap-3 self-end lg:self-auto">
            <span className="eyebrow text-[0.6rem] tracking-[0.26em] text-ink/60">Sort</span>
            <select
              data-testid="shop-sort"
              aria-label="Sort products"
              value={sort}
              onChange={(e) => update({ sort: e.target.value === "newest" ? null : e.target.value })}
              className="border-b border-ink/20 bg-transparent py-1 font-serif text-base text-ink focus:border-ink focus:outline-none"
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {query && (
          <button
            type="button"
            onClick={() => update({ q: null })}
            data-testid="shop-clear-search"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-blush px-4 py-1.5 font-serif text-base text-ink transition-colors hover:bg-petal"
          >
            “{query}” <X size={14} />
          </button>
        )}

        <div className="mt-9">
          {isLoading ? (
            <ProductGridSkeleton />
          ) : isError ? (
            <StatusMessage
              title="We couldn't load the collection"
              action={
                <button type="button" className="btn-outline-shiny" onClick={() => refetch()}>
                  Try again
                </button>
              }
            />
          ) : visible.length === 0 ? (
            <StatusMessage
              title="Nothing here yet"
              action={
                <Link to="/shop" className="btn-outline-shiny">
                  View all pieces
                </Link>
              }
            >
              {query ? "No pieces match your search." : "New pieces are on their way — check back soon."}
            </StatusMessage>
          ) : (
            <>
              <p className="mb-6 text-center font-serif text-base text-ink/60">
                {visible.length} {visible.length === 1 ? "piece" : "pieces"}
              </p>
              <ProductGrid products={visible} />
            </>
          )}
        </div>
      </section>
    </>
  );
};

export default Shop;
