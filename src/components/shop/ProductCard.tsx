import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Heart } from "lucide-react";
import { useWishlist } from "@/context/WishlistContext";
import { formatPrice, isOnSale } from "@/lib/format";
import { cn } from "@/lib/utils";
import { cdnProps } from "@/lib/cdnImage";
import RatingBadge from "@/components/shop/RatingBadge";
import type { Product } from "@/types";

interface ProductCardProps {
  product: Product;
  /** Show the struck-through original price and SALE tag (off on the home page, as in the mockup). */
  showSale?: boolean;
  index?: number;
}

const ProductCard = ({ product, showSale = true, index = 0 }: ProductCardProps) => {
  const { has, toggle } = useWishlist();
  const wished = has(product._id);
  const cover = product.image || product.images?.[0];
  const alternate = product.images?.find((img) => img && img !== cover);
  const soldOut = product.stock <= 0;
  const onSale = showSale && isOnSale(product);

  return (
    <motion.article
      className="group relative"
      data-testid="product-card"
      data-product-id={product._id}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.7, delay: (index % 3) * 0.12, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="relative aspect-[305/343] overflow-hidden bg-mist">
        <Link to={`/product/${product._id}`} aria-label={product.name} className="block h-full w-full">
          {cover ? (
            <img
              {...cdnProps(cover, 400)}
              alt={product.name}
              loading="lazy"
              decoding="async"
              className={cn(
                "h-full w-full object-cover transition-all duration-1000 ease-out group-hover:scale-[1.045]",
                alternate && "group-hover:opacity-0",
              )}
            />
          ) : (
            <div className="grid h-full place-items-center font-display text-xs uppercase tracking-[0.3em] text-ink/40">Shiny</div>
          )}
          {alternate && (
            <img
              {...cdnProps(alternate, 400)}
              alt=""
              aria-hidden
              loading="lazy"
              className="absolute inset-0 h-full w-full scale-[1.045] object-cover opacity-0 transition-all duration-1000 ease-out group-hover:scale-100 group-hover:opacity-100"
            />
          )}

          {/* Slides up on hover only, so the resting card matches the mockup. */}
          <span className="absolute inset-x-0 bottom-0 translate-y-full bg-paper/90 py-2.5 text-center font-display text-[0.62rem] uppercase tracking-[0.32em] text-ink backdrop-blur-sm transition-transform duration-500 ease-out group-hover:translate-y-0">
            {soldOut ? "Sold out" : "View piece"}
          </span>
        </Link>

        {(soldOut || onSale) && (
          <span
            className={cn(
              "pointer-events-none absolute left-3 top-3 px-2.5 py-1 font-display text-[0.58rem] uppercase tracking-[0.25em]",
              soldOut ? "bg-ink/80 text-paper" : "bg-petal text-ink",
            )}
          >
            {soldOut ? "Sold out" : "Sale"}
          </span>
        )}

        <motion.button
          type="button"
          onClick={() => toggle(product._id)}
          whileTap={{ scale: 0.8 }}
          aria-pressed={wished}
          data-testid="product-card-wishlist"
          aria-label={wished ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className="absolute right-2.5 top-2.5 grid h-9 w-9 place-items-center rounded-full text-ink transition-colors hover:bg-paper/70"
        >
          <motion.span key={String(wished)} initial={wished ? { scale: 0.4 } : false} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 14 }}>
            <Heart size={20} strokeWidth={1.4} className={cn("transition-colors", wished ? "fill-rose text-rose" : "fill-transparent")} />
          </motion.span>
        </motion.button>
      </div>

      <Link to={`/product/${product._id}`} className="mt-3.5 block text-center" data-testid="product-card-link">
        <h3 data-testid="product-card-name" className="font-serif text-[1.08rem] font-semibold leading-snug text-ink transition-colors group-hover:text-rose md:text-[1.15rem]">
          {product.name}
        </h3>
        <p className="mt-1 font-serif text-[1rem] font-semibold text-ink/90 md:text-[1.05rem]">
          {onSale && <span className="mr-2 text-ink/45 line-through">{formatPrice(product.compareAtPrice)}</span>}
          <span data-testid="product-card-price">{formatPrice(product.price)}</span>
        </p>
        <RatingBadge rating={product.rating} count={product.reviews} className="mt-1 justify-center" />
      </Link>
    </motion.article>
  );
};

export default ProductCard;
