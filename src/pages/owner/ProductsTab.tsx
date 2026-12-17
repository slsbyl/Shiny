import { useState } from "react";
import { Edit3, Link2, Plus, Trash2 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import PanelHeader from "@/components/dashboard/PanelHeader";
import ProductFormDialog from "@/components/dashboard/ProductFormDialog";
import { productsApi } from "@/api/products";
import { queryKeys } from "@/hooks/useCatalog";
import { useToast } from "@/hooks/use-toast";
import { getErrorMessage } from "@/lib/api";
import { formatPrice, isOnSale } from "@/lib/format";
import { cn } from "@/lib/utils";
import { copyText, productShareUrl } from "@/lib/share";
import { cdnProps } from "@/lib/cdnImage";
import type { Product, ProductInput } from "@/types";

const ProductsTab = ({ products }: { products: Product[] }) => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [editing, setEditing] = useState<Product | null>(null);
  const [open, setOpen] = useState(false);
  const categories = Array.from(new Set(products.map((p) => p.category).filter((c): c is string => Boolean(c))));

  // ["products"] covers the shop catalogue and the staff list; analytics depend on prices and costs too.
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.products }),
      queryClient.invalidateQueries({ queryKey: ["analytics"] }),
    ]);

  const save = async (input: ProductInput) => {
    if (editing) {
      await productsApi.update(editing._id, input);
    } else {
      // A new product has nothing to clear, so empty optional prices are simply left out.
      const { compareAtPrice, costPrice, ...rest } = input;
      await productsApi.create({ ...rest, ...(compareAtPrice ? { compareAtPrice } : {}), ...(costPrice != null ? { costPrice } : {}) });
    }
    await refresh();
    toast({ title: editing ? "Product updated" : "Product added" });
  };

  const remove = useMutation({
    mutationFn: (id: string) => productsApi.remove(id),
    onSuccess: () => {
      refresh();
      toast({ title: "Product deleted" });
    },
    onError: (err) => toast({ title: "Couldn't delete", description: getErrorMessage(err), variant: "destructive" }),
  });

  return (
    <div className="panel p-5 md:p-7">
      <PanelHeader
        title="Products"
        note={`${products.length} pieces in the catalogue`}
        action={
          <button
            type="button"
            className="btn-shiny px-6 py-2.5"
            data-testid="owner-add-product"
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            <Plus size={15} /> Add product
          </button>
        }
      />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[52rem] text-left">
          <thead>
            <tr className="border-b border-ink/10">
              {["Product", "Category", "Price", "Cost", "Profit / piece", "Stock", "Sold", ""].map((h) => (
                <th key={h} className="eyebrow py-3 pr-3 text-[0.55rem] font-normal tracking-[0.2em] text-ink/55">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr key={product._id} data-testid="owner-product-row" data-product-id={product._id} className="border-b border-ink/5 transition-colors hover:bg-blush/25">
                <td className="py-3 pr-3">
                  <div className="flex items-center gap-3">
                    <div className="h-14 w-11 shrink-0 overflow-hidden bg-mist">
                      {product.image && <img {...cdnProps(product.image, 80)} alt="" loading="lazy" className="h-full w-full object-cover" />}
                    </div>
                    <div>
                      <p className="font-serif text-base font-semibold">{product.name}</p>
                      <p className="space-x-1.5 font-body text-[0.625rem] uppercase tracking-wider text-ink/50">
                        {product.isNewArrival && <span>New</span>}
                        {product.isBestSeller && <span>· Best</span>}
                        {isOnSale(product) && <span className="text-rose">· Sale</span>}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="py-3 pr-3 font-serif text-base text-ink/70">{product.category || "—"}</td>
                <td className="py-3 pr-3 font-serif text-base">
                  {formatPrice(product.price)}
                  {isOnSale(product) && <span className="ml-1.5 text-sm text-ink/40 line-through">{formatPrice(product.compareAtPrice)}</span>}
                </td>
                <td className="py-3 pr-3 font-serif text-base text-ink/70" data-testid="owner-product-cost">
                  {typeof product.costPrice === "number" ? formatPrice(product.costPrice) : <span className="font-body text-[0.65rem] uppercase tracking-wider text-amber-700">Add cost</span>}
                </td>
                <td className="py-3 pr-3 font-serif text-base">
                  {typeof product.costPrice === "number" ? (
                    <span className={product.price - product.costPrice < 0 ? "text-destructive" : "text-emerald-800"}>
                      {formatPrice(product.price - product.costPrice)}
                      {/* A free piece (price 0) has no margin percentage: dividing by 0 showed "-Infinity%" (DEF-011). */}
                      {product.price > 0 && (
                        <span className="ml-1.5 text-sm text-ink/45">{Math.round(((product.price - product.costPrice) / product.price) * 100)}%</span>
                      )}
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
                <td className={cn("py-3 pr-3 font-serif text-base", product.stock === 0 ? "text-destructive" : product.stock <= 5 && "text-amber-700")}>
                  {product.stock === 0 ? "Sold out" : product.stock}
                </td>
                <td className="py-3 pr-3 font-serif text-base text-ink/70">{product.soldCount ?? 0}</td>
                <td className="whitespace-nowrap py-3 text-right">
                  <button
                    type="button"
                    className="p-2 text-ink/50 hover:text-ink"
                    aria-label={`Copy share link for ${product.name}`}
                    title="Copy share link (for posts, stories and ads)"
                    data-testid="owner-product-share"
                    onClick={async () => {
                      if (await copyText(productShareUrl(product._id))) {
                        toast({ title: "Share link copied", description: "Shows the photo, name and price when posted." });
                      } else {
                        toast({ title: "Couldn't copy the link", variant: "destructive" });
                      }
                    }}
                  >
                    <Link2 size={15} />
                  </button>
                  <button
                    type="button"
                    className="p-2 text-ink/50 hover:text-ink"
                    aria-label={`Edit ${product.name}`}
                    data-testid="owner-product-edit"
                    onClick={() => {
                      setEditing(product);
                      setOpen(true);
                    }}
                  >
                    <Edit3 size={15} />
                  </button>
                  <button
                    type="button"
                    className="p-2 text-ink/50 hover:text-destructive"
                    aria-label={`Delete ${product.name}`}
                    data-testid="owner-product-delete"
                    onClick={() => window.confirm(`Delete “${product.name}”? This can't be undone.`) && remove.mutate(product._id)}
                  >
                    <Trash2 size={15} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ProductFormDialog open={open} product={editing} categories={categories} onClose={() => setOpen(false)} onSave={save} />
    </div>
  );
};

export default ProductsTab;
