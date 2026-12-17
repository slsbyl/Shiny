import { useEffect, useState, type FormEvent } from "react";
import { ImagePlus, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import FormError from "@/components/auth/FormError";
import { getErrorMessage } from "@/lib/api";
import { DEFAULT_CATEGORIES, SIZE_OPTIONS } from "@/lib/constants";
import { formatPrice, swatchColor } from "@/lib/format";
import { fileToDataUrl } from "@/lib/image";
import { cn } from "@/lib/utils";
import { cdnProps } from "@/lib/cdnImage";
import type { Product, ProductInput, SizeChartRow } from "@/types";

interface Props {
  open: boolean;
  product: Product | null;
  categories: string[];
  onClose: () => void;
  onSave: (input: ProductInput) => Promise<unknown>;
}

const MAX_IMAGES = 8;

type Measure = Exclude<keyof SizeChartRow, "size">;
const MEASURES: { key: Measure; label: string }[] = [
  { key: "bust", label: "Bust" },
  { key: "waist", label: "Waist" },
  { key: "hips", label: "Hips" },
  { key: "length", label: "Length" },
];

const ProductFormDialog = ({ open, product, categories, onClose, onSave }: Props) => {
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [price, setPrice] = useState("");
  const [compareAt, setCompareAt] = useState("");
  const [cost, setCost] = useState("");
  const [stock, setStock] = useState("");
  const [description, setDescription] = useState("");
  const [sizes, setSizes] = useState<string[]>([]);
  const [colors, setColors] = useState<string[]>([]);
  const [colorDraft, setColorDraft] = useState("#ECAFB7");
  const [perColor, setPerColor] = useState(false);
  const [colorCounts, setColorCounts] = useState<Record<string, string>>({});
  /** This piece's size guide: measurements per size, typed by the owner. */
  const [hasGuide, setHasGuide] = useState(false);
  const [guide, setGuide] = useState<Record<string, Partial<Record<Measure, string>>>>({});
  const [guideNote, setGuideNote] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [isNew, setIsNew] = useState(true);
  const [isBest, setIsBest] = useState(false);
  const [notify, setNotify] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(product?.name ?? "");
    setCategory(product?.category ?? "");
    setPrice(product ? String(product.price) : "");
    setCompareAt(product?.compareAtPrice ? String(product.compareAtPrice) : "");
    setCost(typeof product?.costPrice === "number" ? String(product.costPrice) : "");
    setStock(product ? String(product.stock) : "");
    setDescription(product?.description ?? "");
    setSizes(product?.sizes ?? []);
    setColors(product?.colors ?? []);
    const counts = product?.colorStock ?? {};
    setPerColor(Object.keys(counts).length > 0);
    setColorCounts(Object.fromEntries(Object.entries(counts).map(([key, value]) => [key, String(value)])));
    const chart = product?.sizeChart;
    setHasGuide(Boolean(chart?.rows?.length));
    setGuide(Object.fromEntries((chart?.rows ?? []).map(({ size: rowSize, ...measures }) => [rowSize, measures])));
    setGuideNote(chart?.note ?? "");
    setImages(Array.from(new Set([product?.image, ...(product?.images ?? [])].filter((i): i is string => Boolean(i)))));
    setIsNew(product?.isNewArrival ?? true);
    setIsBest(product?.isBestSeller ?? false);
    setNotify(true);
    setError(null);
  }, [open, product]);

  const addImages = async (files: FileList | null) => {
    if (!files) return;
    setError(null);
    try {
      const next = await Promise.all(Array.from(files).slice(0, MAX_IMAGES - images.length).map((f) => fileToDataUrl(f)));
      setImages((current) => [...current, ...next].slice(0, MAX_IMAGES));
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const addColor = () => {
    const value = colorDraft.trim();
    if (value && !colors.includes(value) && colors.length < 20) setColors((c) => [...c, value]);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const priceNum = Number(price);
    const byColor = perColor && colors.length > 0;
    const colorNums = Object.fromEntries(colors.map((c) => [c, Number(colorCounts[c] ?? "")]));
    if (byColor && Object.values(colorNums).some((n) => !Number.isInteger(n) || n < 0)) {
      return setError("Enter how many pieces you have of each colour (0 or more).");
    }
    const stockNum = byColor ? Object.values(colorNums).reduce((sum, n) => sum + n, 0) : Number(stock);
    const compareNum = compareAt.trim() ? Number(compareAt) : null;
    const costNum = cost.trim() ? Number(cost) : null;
    if (!name.trim()) return setError("Please enter a product name.");
    if (!Number.isFinite(priceNum) || priceNum <= 0) return setError("Price must be greater than 0.");
    if (compareNum !== null && (!Number.isFinite(compareNum) || compareNum <= priceNum)) {
      return setError("The original price must be higher than the sale price (or left empty).");
    }
    if (costNum !== null && (!Number.isFinite(costNum) || costNum < 0)) return setError("Cost must be 0 or more (or left empty).");
    if (!Number.isInteger(stockNum) || stockNum < 0) return setError("Stock must be a whole number, 0 or more.");
    if (sizes.length === 0) return setError("Choose at least one size.");
    // Rows follow the sizes chosen above, in the usual size order.
    const guideRows = SIZE_OPTIONS.filter((option) => sizes.includes(option)).map((option) => ({
      size: option,
      ...Object.fromEntries(MEASURES.map(({ key }) => [key, guide[option]?.[key]?.trim() ?? ""]).filter(([, value]) => value)),
    }));
    if (hasGuide && !guideRows.some((row) => Object.keys(row).length > 1)) {
      return setError("Fill in at least one measurement in the size guide, or untick it.");
    }
    if (images.length === 0) return setError("Add at least one photo.");

    setBusy(true);
    try {
      await onSave({
        name: name.trim(),
        category: category.trim() || undefined,
        price: priceNum,
        compareAtPrice: compareNum,
        costPrice: costNum,
        stock: stockNum,
        // null switches a product back from per-colour counts to a single stock figure.
        colorStock: byColor ? colorNums : product?.colorStock ? null : undefined,
        // null removes a size guide the owner switched off.
        sizeChart: hasGuide ? { rows: guideRows, note: guideNote.trim() || undefined } : product?.sizeChart ? null : undefined,
        description: description.trim() || undefined,
        sizes,
        colors,
        image: images[0],
        images,
        isNewArrival: isNew,
        isBestSeller: isBest,
        ...(product ? {} : { notifySubscribers: notify }),
      });
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "The product could not be saved."));
    } finally {
      setBusy(false);
    }
  };

  const categoryOptions = Array.from(new Set([...categories, ...DEFAULT_CATEGORIES]));

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-xl overflow-y-auto rounded-md bg-paper">
        <DialogHeader>
          <DialogTitle className="eyebrow text-base tracking-[0.24em]">{product ? "Edit product" : "Add product"}</DialogTitle>
          <DialogDescription className="font-serif text-base">Prices are in EGP. Add an original price to put a piece on sale, and the cost per piece to track profit. Shoppers never see the cost.</DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <FormError message={error} />
          <div>
            <label className="field-label" htmlFor="pf-name">Name</label>
            <input id="pf-name" className="field" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label" htmlFor="pf-category">Category</label>
              <input id="pf-category" className="field" list="pf-categories" maxLength={60} value={category} onChange={(e) => setCategory(e.target.value)} />
              <datalist id="pf-categories">
                {categoryOptions.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="field-label" htmlFor="pf-stock">Stock</label>
              <input
                id="pf-stock"
                type="number"
                min={0}
                step={1}
                className="field read-only:bg-mist/60"
                readOnly={perColor && colors.length > 0}
                value={perColor && colors.length > 0 ? colors.reduce((sum, c) => sum + (Number(colorCounts[c]) || 0), 0) : stock}
                onChange={(e) => setStock(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="pf-price">Price</label>
              <input id="pf-price" type="number" min={0} step="0.01" className="field" value={price} onChange={(e) => setPrice(e.target.value)} />
            </div>
            <div>
              <label className="field-label" htmlFor="pf-compare">Original price (sale)</label>
              <input id="pf-compare" type="number" min={0} step="0.01" className="field" placeholder="Optional" value={compareAt} onChange={(e) => setCompareAt(e.target.value)} />
            </div>
            <div>
              <label className="field-label" htmlFor="pf-cost">Cost per piece</label>
              <input id="pf-cost" type="number" min={0} step="0.01" className="field" placeholder="For profit" value={cost} onChange={(e) => setCost(e.target.value)} />
              {(() => {
                const p = Number(price);
                const c = Number(cost);
                if (!cost.trim() || !(p > 0) || !Number.isFinite(c)) return null;
                return (
                  <p className={cn("mt-1 font-body text-[0.65rem]", p - c < 0 ? "text-destructive" : "text-ink/55")} data-testid="pf-margin">
                    Profit {formatPrice(p - c)} a piece · {Math.round(((p - c) / p) * 100)}%
                  </p>
                );
              })()}
            </div>
          </div>

          <fieldset>
            <legend className="field-label">Sizes</legend>
            <div className="flex flex-wrap gap-2">
              {SIZE_OPTIONS.map((size) => (
                <button
                  key={size}
                  type="button"
                  aria-pressed={sizes.includes(size)}
                  data-testid={`pf-size-${size}`}
                  onClick={() => setSizes((s) => (s.includes(size) ? s.filter((x) => x !== size) : [...s, size]))}
                  className={cn("h-9 min-w-[2.75rem] border px-2 font-display text-xs", sizes.includes(size) ? "border-ink bg-ink text-paper" : "border-ink/25 hover:border-ink")}
                >
                  {size}
                </button>
              ))}
            </div>
          </fieldset>

          {sizes.length > 0 && (
            <fieldset>
              <legend className="field-label">Size guide</legend>
              <label className="flex items-center gap-2 font-serif text-base">
                <input type="checkbox" className="h-4 w-4 accent-[#E26F8A]" data-testid="pf-size-guide-toggle" checked={hasGuide} onChange={(e) => setHasGuide(e.target.checked)} />
                Add a size guide for this piece (customers open it next to the sizes)
              </label>
              {hasGuide && (
                <div className="mt-2">
                  <p className="mb-2 font-body text-xs text-ink/60">Measurements in cm, for example 86–90. Leave a column empty to hide it.</p>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[420px] border-collapse font-body text-xs">
                      <thead>
                        <tr className="text-left">
                          <th scope="col" className="py-1 pr-2 font-display text-[0.6rem] uppercase tracking-[0.16em]">Size</th>
                          {MEASURES.map(({ label }) => (
                            <th key={label} scope="col" className="px-1 py-1 font-display text-[0.6rem] uppercase tracking-[0.16em]">{label}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {SIZE_OPTIONS.filter((option) => sizes.includes(option)).map((option) => (
                          <tr key={option} data-testid="pf-size-guide-row">
                            <th scope="row" className="py-1 pr-2 text-left font-display text-xs">{option}</th>
                            {MEASURES.map(({ key, label }) => (
                              <td key={key} className="px-1 py-1">
                                <input
                                  className="h-9 w-full min-w-[72px] border border-input bg-white px-2"
                                  maxLength={20}
                                  aria-label={`${label} for size ${option}`}
                                  data-testid={`pf-size-guide-${option}-${key}`}
                                  value={guide[option]?.[key] ?? ""}
                                  onChange={(e) => setGuide((all) => ({ ...all, [option]: { ...all[option], [key]: e.target.value } }))}
                                />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <input
                    className="field mt-2"
                    maxLength={300}
                    aria-label="Size guide note"
                    data-testid="pf-size-guide-note"
                    placeholder="Note (optional), e.g. Between two sizes? Choose the larger one."
                    value={guideNote}
                    onChange={(e) => setGuideNote(e.target.value)}
                  />
                </div>
              )}
            </fieldset>
          )}

          <fieldset>
            <legend className="field-label">Colours</legend>
            <div className="flex gap-2">
              <input type="color" aria-label="Pick a colour" className="h-11 w-12 cursor-pointer border border-input bg-white p-1" value={/^#[0-9a-f]{6}$/i.test(colorDraft) ? colorDraft : "#000000"} onChange={(e) => setColorDraft(e.target.value)} />
              <input className="field" aria-label="Colour" data-testid="pf-color" maxLength={30} value={colorDraft} onChange={(e) => setColorDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addColor())} placeholder="#ECAFB7 or a colour name" />
              <button type="button" onClick={addColor} className="btn-outline-shiny px-4" data-testid="pf-color-add">
                Add
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {colors.map((c) => (
                <span key={c} className="flex items-center gap-2 rounded-full border border-ink/15 bg-white py-1 pl-1.5 pr-2 font-body text-xs">
                  <span className="h-4 w-4 rounded-full border border-ink/15" style={{ backgroundColor: swatchColor(c) }} />
                  {c}
                  <button type="button" onClick={() => setColors((all) => all.filter((x) => x !== c))} aria-label={`Remove ${c}`}>
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
            {colors.length > 0 && (
              <div className="mt-3">
                <label className="flex items-center gap-2 font-serif text-base">
                  <input type="checkbox" className="h-4 w-4 accent-[#E26F8A]" data-testid="pf-color-stock-toggle" checked={perColor} onChange={(e) => setPerColor(e.target.checked)} />
                  Stock per colour (customers see how many are left in the colour they pick)
                </label>
                {perColor && (
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {colors.map((c, i) => (
                      <label key={c} className="flex items-center gap-2 border border-ink/15 bg-white px-2 py-1.5 font-body text-xs">
                        <span className="h-4 w-4 shrink-0 rounded-full border border-ink/15" style={{ backgroundColor: swatchColor(c) }} />
                        <span className="min-w-0 flex-1 truncate">{c}</span>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          aria-label={`Pieces in ${c}`}
                          data-testid={`pf-color-stock-${i}`}
                          className="h-8 w-16 border border-input px-2 text-right"
                          value={colorCounts[c] ?? ""}
                          onChange={(e) => setColorCounts((all) => ({ ...all, [c]: e.target.value }))}
                        />
                      </label>
                    ))}
                  </div>
                )}
              </div>
            )}
          </fieldset>

          <div>
            <label className="field-label" htmlFor="pf-description">Description</label>
            <textarea id="pf-description" className="field h-20 resize-none py-2" maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          <div>
            <span className="field-label">Photos ({images.length}/{MAX_IMAGES}) — the first one is the cover</span>
            <div className="flex flex-wrap gap-3">
              {images.map((img, i) => (
                <div key={i} className="relative h-24 w-20 bg-mist">
                  <img {...cdnProps(img, 160)} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
                  <button type="button" onClick={() => setImages((c) => c.filter((_, j) => j !== i))} className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-ink text-paper" aria-label="Remove photo">
                    <X size={12} />
                  </button>
                </div>
              ))}
              {images.length < MAX_IMAGES && (
                <label className="grid h-24 w-20 cursor-pointer place-items-center border border-dashed border-ink/30 text-ink/50 hover:border-ink hover:text-ink">
                  <ImagePlus size={20} strokeWidth={1.4} />
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple className="sr-only" data-testid="pf-images" onChange={(e) => addImages(e.target.files)} />
                </label>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-6 font-serif text-base">
            <label className="flex items-center gap-2">
              <input type="checkbox" className="h-4 w-4 accent-[#E26F8A]" data-testid="pf-new" checked={isNew} onChange={(e) => setIsNew(e.target.checked)} /> New arrival
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" className="h-4 w-4 accent-[#E26F8A]" data-testid="pf-best" checked={isBest} onChange={(e) => setIsBest(e.target.checked)} /> Best seller
            </label>
            {!product && (
              <label className="flex items-center gap-2">
                <input type="checkbox" className="h-4 w-4 accent-[#E26F8A]" data-testid="pf-notify" checked={notify} onChange={(e) => setNotify(e.target.checked)} /> Email subscribers about it
              </label>
            )}
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" className="btn-outline-shiny flex-1" onClick={onClose} disabled={busy} data-testid="pf-cancel">
              Cancel
            </button>
            <button type="submit" className="btn-shiny flex-1" disabled={busy} data-testid="pf-submit">
              {busy ? "Saving…" : product ? "Save changes" : "Add product"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ProductFormDialog;
