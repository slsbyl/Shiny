import ProductCard from "@/components/shop/ProductCard";
import { cn } from "@/lib/utils";
import type { Product } from "@/types";

export const ProductGridSkeleton = ({ count = 6 }: { count?: number }) => (
  <div className="grid grid-cols-2 gap-x-4 gap-y-9 md:grid-cols-3 md:gap-x-6 md:gap-y-10" aria-busy="true" aria-label="Loading products">
    {Array.from({ length: count }, (_, i) => (
      <div key={i}>
        <div className="aspect-[305/343] animate-shimmer bg-[linear-gradient(90deg,hsl(var(--mist))_0%,hsl(var(--blush)/0.6)_50%,hsl(var(--mist))_100%)] bg-[length:200%_100%]" />
        <div className="mx-auto mt-4 h-3 w-2/3 rounded bg-mist" />
        <div className="mx-auto mt-2 h-3 w-1/4 rounded bg-mist" />
      </div>
    ))}
  </div>
);

const ProductGrid = ({ products, showSale = true, className }: { products: Product[]; showSale?: boolean; className?: string }) => (
  <div className={cn("grid grid-cols-2 gap-x-4 gap-y-9 md:grid-cols-3 md:gap-x-6 md:gap-y-10", className)}>
    {products.map((product, index) => (
      <ProductCard key={product._id} product={product} showSale={showSale} index={index} />
    ))}
  </div>
);

export default ProductGrid;
