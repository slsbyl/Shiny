import { useState } from "react";
import { motion } from "framer-motion";
import PageHeading from "@/components/layout/PageHeading";
import StatusMessage from "@/components/shop/StatusMessage";
import TryOnPanel from "@/components/vto/TryOnPanel";
import { useProducts } from "@/hooks/useCatalog";
import { formatPrice } from "@/lib/format";
import { cdnProps } from "@/lib/cdnImage";
import { cn } from "@/lib/utils";

const VirtualTryOn = () => {
  const { data: products = [], isLoading } = useProducts();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = products.find((p) => p._id === selectedId) ?? null;

  return (
    <>
      <PageHeading title="Try-On Studio" subtitle="See it on you before it's yours" />
      <section className="mx-auto grid max-w-[1100px] gap-10 px-5 py-12 lg:grid-cols-[1fr_1.15fr]">
        <div>
          <h2 className="eyebrow text-sm tracking-[0.26em]">1 · Choose a piece</h2>
          {isLoading ? (
            <div className="mt-5 grid grid-cols-3 gap-3">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="aspect-[3/4] animate-pulse bg-mist" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <StatusMessage title="No pieces yet" />
          ) : (
            <div className="mt-5 grid grid-cols-3 gap-3">
              {products.map((product) => (
                <motion.button
                  key={product._id}
                  type="button"
                  whileHover={{ y: -3 }}
                  onClick={() => setSelectedId(product._id)}
                  data-testid="vto-product"
                  data-product-id={product._id}
                  aria-pressed={selectedId === product._id}
                  className={cn(
                    "group overflow-hidden bg-mist text-left ring-offset-2 ring-offset-paper transition",
                    selectedId === product._id ? "ring-2 ring-ink" : "hover:ring-1 hover:ring-ink/30",
                  )}
                >
                  <div className="aspect-[3/4] overflow-hidden">
                    {product.image && <img {...cdnProps(product.image, 400)} alt={product.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />}
                  </div>
                  <div className="bg-paper px-1 py-2 text-center">
                    <p className="truncate font-serif text-sm font-semibold">{product.name}</p>
                    <p className="font-serif text-xs text-ink/60">{formatPrice(product.price)}</p>
                  </div>
                </motion.button>
              ))}
            </div>
          )}
        </div>
        <div>
          <h2 className="eyebrow mb-5 text-sm tracking-[0.26em]">2 · Upload & try it on</h2>
          <TryOnPanel product={selected} />
          <p className="mt-4 font-body text-[0.6875rem] leading-relaxed text-ink/50">
            Your photo is sent securely to our try-on service only to create this preview and is not stored by Shiny.
          </p>
        </div>
      </section>
    </>
  );
};

export default VirtualTryOn;
