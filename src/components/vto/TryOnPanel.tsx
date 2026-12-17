import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, ImagePlus, RefreshCw, Sparkles } from "lucide-react";
import { vtoApi } from "@/api/vto";
import { getErrorMessage } from "@/lib/api";
import { fileToDataUrl, urlToDataUrl } from "@/lib/image";
import { cdnJpeg, cdnProps } from "@/lib/cdnImage";
import type { Product } from "@/types";

/**
 * Upload a photo, send it with the garment image to the try-on service, show the result.
 * The photo is only kept in memory for this preview.
 */
const TryOnPanel = ({ product }: { product: Product | null }) => {
  const [photo, setPhoto] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const choosePhoto = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setResult(null);
    try {
      setPhoto(await fileToDataUrl(file, 1024));
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const run = async () => {
    const garment = product?.image || product?.images?.[0];
    if (!photo || !product || !garment) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      // A 1024px JPEG is plenty for the model and uploads quickly on a phone.
      const productImage = await urlToDataUrl(cdnJpeg(garment, 1024));
      setResult(await vtoApi.tryOn({ humanImage: photo, productImage, category: product.category }));
    } catch (err) {
      setError(getErrorMessage(err, "The try-on service is busy right now. Please try again in a minute."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <label className="group relative grid aspect-[3/4] cursor-pointer place-items-center overflow-hidden border border-dashed border-ink/25 bg-mist/60 text-center transition-colors hover:border-petal-deep">
        {photo ? (
          <img src={photo} alt="Your photo" data-testid="vto-photo-preview" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <span className="px-6">
            <ImagePlus className="mx-auto mb-3 h-8 w-8 text-ink/50 transition-transform group-hover:scale-110" strokeWidth={1.3} />
            <span className="eyebrow block text-[0.62rem] tracking-[0.26em] text-ink/80">Upload your photo</span>
            <span className="mt-2 block font-serif text-sm text-ink/60">A clear, front-facing full-body photo works best.</span>
          </span>
        )}
        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" data-testid="vto-photo-input" onChange={(e) => choosePhoto(e.target.files?.[0])} />
      </label>

      <div className="relative grid aspect-[3/4] place-items-center overflow-hidden bg-blush/50">
        <AnimatePresence mode="wait">
          {busy ? (
            <motion.div key="busy" data-testid="vto-busy" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="px-6 text-center">
              <Sparkles className="mx-auto h-8 w-8 animate-pulse text-rose" strokeWidth={1.3} />
              <p className="eyebrow mt-4 text-[0.62rem] tracking-[0.26em] text-ink">Styling your look…</p>
              <p className="mt-2 font-serif text-sm text-ink/60">This can take up to a minute.</p>
            </motion.div>
          ) : result ? (
            <motion.img
              key="result"
              data-testid="vto-result"
              src={result}
              alt={`You wearing ${product?.name ?? "the piece"}`}
              initial={{ opacity: 0, scale: 1.04 }}
              animate={{ opacity: 1, scale: 1 }}
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="px-6 text-center">
              {product?.image ? (
                <img {...cdnProps(product.image, 120)} alt={product.name} className="mx-auto mb-4 h-32 w-24 object-cover shadow-soft" />
              ) : null}
              <p className="eyebrow text-[0.62rem] tracking-[0.26em] text-ink/70" data-testid="vto-selected">{product ? product.name : "Choose a piece"}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {error && <p className="font-body text-sm text-destructive sm:col-span-2" role="alert" data-testid="vto-error">{error}</p>}

      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <button type="button" className="btn-shiny flex-1" data-testid="vto-run" disabled={!photo || !product || busy} onClick={run}>
          {result ? <RefreshCw size={16} strokeWidth={1.5} /> : <Sparkles size={16} strokeWidth={1.5} />}
          {result ? "Try again" : "Try it on"}
        </button>
        {result && (
          <a href={result} download="shiny-try-on.png" data-testid="vto-save" target="_blank" rel="noopener noreferrer" className="btn-outline-shiny">
            <Download size={15} strokeWidth={1.5} /> Save
          </a>
        )}
      </div>
    </div>
  );
};

export default TryOnPanel;
