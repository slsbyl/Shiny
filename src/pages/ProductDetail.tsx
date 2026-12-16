import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, Heart, Minus, Plus, Share2, Sparkles, Truck } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import SectionTitle from "@/components/brand/SectionTitle";
import PageLoader from "@/components/layout/PageLoader";
import ProductGrid from "@/components/shop/ProductGrid";
import StatusMessage from "@/components/shop/StatusMessage";
import TryOnPanel from "@/components/vto/TryOnPanel";
import ProductReviews from "@/components/shop/ProductReviews";
import RatingBadge from "@/components/shop/RatingBadge";
import SizeGuide from "@/components/shop/SizeGuide";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { useProduct, useProducts, useShippingInfo } from "@/hooks/useCatalog";
import { useToast } from "@/hooks/use-toast";
import { colorLabel, formatPrice, isOnSale, swatchColor } from "@/lib/format";
import { cn } from "@/lib/utils";
import { shareProduct } from "@/lib/share";
import { cdnProps } from "@/lib/cdnImage";
import { pixel } from "@/lib/metaPixel";

const ProductDetail = () => {
  const { id } = useParams();
  const { data: product, isLoading, isError } = useProduct(id);
  const { data: allProducts = [] } = useProducts();
  const { freeShippingThreshold } = useShippingInfo();
  const { items, addItem } = useCart();
  const { has, toggle } = useWishlist();
  const { toast } = useToast();

  const [activeImage, setActiveImage] = useState<string | undefined>();
  const [size, setSize] = useState<string>();
  const [color, setColor] = useState<string>();
  const [quantity, setQuantity] = useState(1);
  const [tryOnOpen, setTryOnOpen] = useState(false);
  const [added, setAdded] = useState(false);

  const gallery = useMemo(() => {
    if (!product) return [];
    return Array.from(new Set([product.image, ...(product.images ?? [])].filter((img): img is string => Boolean(img))));
  }, [product]);

  useEffect(() => {
    if (product) pixel.viewProduct(product._id, product.price);
  }, [product]);

  useEffect(() => {
    setActiveImage(gallery[0]);
    setSize(product?.sizes?.length === 1 ? product.sizes[0] : undefined);
    setColor(product?.colors?.length === 1 ? product.colors[0] : undefined);
    setQuantity(1);
  }, [product, gallery]);

  const related = useMemo(() => {
    if (!product) return [];
    const same = allProducts.filter((p) => p._id !== product._id && p.category === product.category);
    const others = allProducts.filter((p) => p._id !== product._id && p.category !== product.category);
    return [...same, ...others].slice(0, 3);
  }, [allProducts, product]);

  if (isLoading) return <PageLoader />;
  if (isError || !product) {
    return (
      <StatusMessage
        title="This piece isn't available"
        action={
          <Link to="/shop" className="btn-shiny">
            Back to shop
          </Link>
        }
      >
        It may have sold out or been removed.
      </StatusMessage>
    );
  }

  // Stock per colour, when the owner tracks it: the chosen colour's count is what can be bought.
  const tracksColor = Boolean(product.colorStock && Object.keys(product.colorStock).length);
  const colorLeft = (option: string) => product.colorStock?.[option] ?? 0;
  const colorSlug = (option: string) => colorLabel(option).toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const chosenLeft = tracksColor && color ? colorLeft(color) : product.stock;
  const inCart = items
    .filter((line) => line.productId === product._id && (!tracksColor || line.color === color))
    .reduce((sum, line) => sum + line.quantity, 0);
  const available = Math.max(0, chosenLeft - inCart);
  const soldOut = product.stock <= 0;
  const needsSize = (product.sizes?.length ?? 0) > 0;
  const needsColor = (product.colors?.length ?? 0) > 0;
  const wished = has(product._id);

  const addToBag = () => {
    if ((needsSize && !size) || (needsColor && !color)) {
      toast({ title: "Almost there", description: `Please choose a ${needsSize && !size ? "size" : "colour"} first.` });
      return;
    }
    if (quantity > available) {
      toast({
        title: "Not enough stock",
        description: available > 0 ? `Only ${available} more can be added.` : "You already have every available piece in your bag.",
        variant: "destructive",
      });
      return;
    }
    addItem({
      productId: product._id,
      productName: product.name,
      price: product.price,
      image: product.image ?? gallery[0],
      size,
      color,
      quantity,
      stock: chosenLeft,
    });
    pixel.addToBag(product._id, product.price, quantity);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1600);
    toast({ title: "Added to your bag", description: `${quantity} × ${product.name}` });
  };

  return (
    <>
      <section className="mx-auto max-w-[1100px] px-5 pb-6 pt-8 md:px-8 md:pt-10">
        <Link to="/shop" className="eyebrow inline-flex items-center gap-1.5 text-[0.62rem] tracking-[0.24em] text-ink/70 hover:text-ink">
          <ChevronLeft size={14} /> Back to shop
        </Link>

        <div className="mt-6 grid gap-10 md:grid-cols-[1.05fr_1fr] md:gap-14">
          {/* Gallery */}
          <div>
            <div className="relative aspect-[305/343] overflow-hidden bg-mist">
              <AnimatePresence mode="wait">
                {activeImage && (
                  <motion.img
                    key={activeImage}
                    {...cdnProps(activeImage, 640)}
                    alt={product.name}
                    initial={{ opacity: 0, scale: 1.03 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.5 }}
                    className="h-full w-full object-cover"
                  />
                )}
              </AnimatePresence>
              {isOnSale(product) && (
                <span className="absolute left-4 top-4 bg-petal px-3 py-1 font-display text-[0.6rem] uppercase tracking-[0.25em] text-ink">Sale</span>
              )}
            </div>
            {gallery.length > 1 && (
              <div className="mt-3 flex gap-3">
                {gallery.map((img, i) => (
                  <button
                    key={img.slice(-40) + i}
                    type="button"
                    onClick={() => setActiveImage(img)}
                    data-testid={`pd-thumb-${i}`}
                    aria-label={`Show image ${i + 1}`}
                    className={cn("h-24 w-20 overflow-hidden bg-mist ring-offset-2 transition", activeImage === img ? "ring-1 ring-ink" : "opacity-70 hover:opacity-100")}
                  >
                    <img {...cdnProps(img, 96)} alt="" loading="lazy" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details */}
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6, delay: 0.1 }}>
            {product.category && <p className="eyebrow text-[0.62rem] tracking-[0.32em] text-ink/60">{product.category}</p>}
            <h1 className="mt-3 font-display text-[clamp(2rem,3.6vw,2.9rem)] leading-tight text-ink">{product.name}</h1>
            <p className="mt-3 font-serif text-2xl font-semibold text-ink">
              {isOnSale(product) && <span className="mr-3 text-ink/40 line-through">{formatPrice(product.compareAtPrice)}</span>}
              {formatPrice(product.price)}
            </p>
            {Boolean(product.reviews) && (
              <a href="#reviews-title" className="mt-2 inline-block" aria-label="Read the reviews">
                <RatingBadge rating={product.rating} count={product.reviews} size={15} />
              </a>
            )}
            {product.description && <p className="mt-5 font-serif text-[1.15rem] leading-relaxed text-ink/80">{product.description}</p>}

            {needsSize && (
              <fieldset className="mt-8">
                <div className="flex items-end justify-between gap-3">
                  <legend className="field-label">Size{size ? ` — ${size}` : ""}</legend>
                  {product.sizeChart?.rows?.length ? <SizeGuide chart={product.sizeChart} selected={size} /> : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.sizes?.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setSize(option)}
                      data-testid={`pd-size-${option}`}
                      aria-pressed={size === option}
                      className={cn(
                        "h-11 min-w-[3rem] border px-3 font-display text-xs tracking-[0.12em] transition-all duration-200",
                        size === option ? "border-ink bg-ink text-paper" : "border-ink/25 text-ink hover:border-ink",
                      )}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}

            {needsColor && (
              <fieldset className="mt-6">
                <legend className="field-label">Colour{color ? ` — ${colorLabel(color)}` : ""}</legend>
                <div className={cn("flex flex-wrap", tracksColor ? "gap-x-4 gap-y-3" : "gap-3")}>
                  {product.colors?.map((option) => (
                    <div key={option} className="flex flex-col items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setColor(option)}
                        data-testid={`pd-color-${colorSlug(option)}`}
                        aria-pressed={color === option}
                        aria-label={tracksColor && colorLeft(option) === 0 ? `${colorLabel(option)} (sold out)` : colorLabel(option)}
                        title={colorLabel(option)}
                        className={cn(
                          "relative h-9 w-9 overflow-hidden rounded-full border border-ink/20 ring-offset-2 ring-offset-paper transition-all duration-200 hover:scale-110",
                          color === option && "ring-2 ring-ink",
                          tracksColor && colorLeft(option) === 0 && "opacity-45",
                        )}
                        style={{ backgroundColor: swatchColor(option) }}
                      >
                        {tracksColor && colorLeft(option) === 0 && (
                          <span aria-hidden className="absolute left-1/2 top-[-10%] h-[120%] w-px -translate-x-1/2 rotate-45 bg-ink/70" />
                        )}
                      </button>
                      {tracksColor && (
                        <span
                          className={cn(
                            "whitespace-nowrap text-[11px] uppercase tracking-[0.12em]",
                            colorLeft(option) === 0 ? "text-ink/45" : colorLeft(option) <= 3 ? "text-rose" : "text-ink/60",
                          )}
                          data-testid={`pd-color-count-${colorSlug(option)}`}
                        >
                          {colorLeft(option) === 0 ? "Sold out" : `${colorLeft(option)} left`}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
                {tracksColor && color && (
                  <p
                    className={cn("mt-3 font-serif text-base", colorLeft(color) === 0 ? "text-destructive" : colorLeft(color) <= 3 ? "italic text-rose" : "text-ink/75")}
                    data-testid="pd-color-stock"
                    aria-live="polite"
                  >
                    {colorLeft(color) === 0
                      ? `${colorLabel(color)} is sold out — try another colour.`
                      : colorLeft(color) <= 3
                        ? `Only ${colorLeft(color)} left in ${colorLabel(color)}.`
                        : `${colorLeft(color)} pieces available in ${colorLabel(color)}.`}
                  </p>
                )}
              </fieldset>
            )}

            <div className="mt-8 flex flex-wrap items-stretch gap-3">
              <div className="flex items-center border border-ink/25">
                <button type="button" className="grid h-12 w-11 place-items-center hover:bg-blush/50" onClick={() => setQuantity((q) => Math.max(1, q - 1))} aria-label="Decrease quantity" data-testid="pd-qty-decrease">
                  <Minus size={14} />
                </button>
                <span className="w-8 text-center font-serif text-lg" aria-live="polite" data-testid="pd-qty">{quantity}</span>
                <button
                  type="button"
                  className="grid h-12 w-11 place-items-center hover:bg-blush/50 disabled:opacity-40"
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, available), 50, q + 1))}
                  disabled={quantity >= Math.min(Math.max(1, available), 50)}
                  aria-label="Increase quantity"
                  data-testid="pd-qty-increase"
                >
                  <Plus size={14} />
                </button>
              </div>

              <button type="button" className="btn-shiny flex-1" disabled={soldOut || (tracksColor && Boolean(color) && colorLeft(color as string) === 0)} onClick={addToBag} data-testid="pd-add-to-bag">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span key={soldOut ? "sold" : added ? "added" : "add"} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -10, opacity: 0 }}>
                    {soldOut ? "Sold out" : added ? "Added ✓" : "Add to bag"}
                  </motion.span>
                </AnimatePresence>
              </button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.85 }}
                onClick={() => toggle(product._id)}
                aria-pressed={wished}
                aria-label={wished ? "Remove from wishlist" : "Save to wishlist"}
                data-testid="pd-wishlist"
                className="grid w-12 place-items-center border border-ink/25 hover:border-ink"
              >
                <Heart size={19} strokeWidth={1.4} className={wished ? "fill-rose text-rose" : ""} />
              </motion.button>
            </div>

            {!soldOut && !tracksColor && product.stock <= 5 && (
              <p className="mt-3 font-serif text-base italic text-rose">Only {product.stock} left — don't miss it.</p>
            )}

            <button
              type="button"
              onClick={() => setTryOnOpen(true)}
              data-testid="pd-try-on"
              className="mt-5 inline-flex items-center gap-2 font-display text-[0.68rem] uppercase tracking-[0.24em] text-ink underline decoration-petal decoration-2 underline-offset-[6px] transition-colors hover:text-rose"
            >
              <Sparkles size={15} strokeWidth={1.5} /> Virtual try-on
            </button>
            <button
              type="button"
              onClick={async () => {
                const result = await shareProduct(product);
                if (result === "copied") toast({ title: "Link copied", description: "Paste it in a post, story or chat." });
                if (result === "failed") toast({ title: "Couldn't copy the link", variant: "destructive" });
              }}
              data-testid="pd-share"
              className="ms-6 mt-5 inline-flex items-center gap-2 font-display text-[0.68rem] uppercase tracking-[0.24em] text-ink underline decoration-petal decoration-2 underline-offset-[6px] transition-colors hover:text-rose"
            >
              <Share2 size={15} strokeWidth={1.5} /> Share
            </button>

            <p className="mt-8 flex items-center gap-3 border-t border-ink/10 pt-5 font-serif text-base text-ink/75">
              <Truck size={18} strokeWidth={1.3} /> Free shipping on orders over {formatPrice(freeShippingThreshold)}
            </p>
          </motion.div>
        </div>
      </section>

      {related.length > 0 && (
        <section className="mx-auto max-w-[1010px] px-5 py-12 md:px-6">
          <SectionTitle title="You may also like" />
          <ProductGrid products={related} className="mt-10" />
        </section>
      )}

      <ProductReviews key={product._id} productId={product._id} />

      <Dialog open={tryOnOpen} onOpenChange={setTryOnOpen}>
        <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto rounded-md border-ink/10 bg-paper">
          <DialogHeader>
            <DialogTitle className="eyebrow text-base tracking-[0.24em]">Virtual try-on</DialogTitle>
            <DialogDescription className="font-serif text-base">See how {product.name} looks on you.</DialogDescription>
          </DialogHeader>
          <TryOnPanel product={product} />
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ProductDetail;
