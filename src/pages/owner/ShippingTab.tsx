import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import PanelHeader from "@/components/dashboard/PanelHeader";
import { shippingApi } from "@/api/shipping";
import { queryKeys, useShippingInfo } from "@/hooks/useCatalog";
import { useToast } from "@/hooks/use-toast";
import { getErrorMessage } from "@/lib/api";
import { EGYPT_GOVERNORATES } from "@/lib/constants";
import { formatPrice } from "@/lib/format";

const ShippingTab = () => {
  const { rates, freeShippingThreshold, isSuccess } = useShippingInfo();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [draft, setDraft] = useState<Record<string, number>>({});

  useEffect(() => {
    if (isSuccess) setDraft(rates);
    // Only seed the form when the server data arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSuccess]);

  const save = useMutation({
    // A negative or unreadable fee is refused, not quietly saved as 0 (free delivery) (DEF-014).
    mutationFn: async () => {
      const wrong = Object.entries(draft).filter(([, v]) => !Number.isFinite(Number(v)) || Number(v) < 0).map(([gov]) => gov);
      if (wrong.length) throw new Error(`Delivery fees must be 0 or more. Check: ${wrong.join("، ")}.`);
      return shippingApi.save(Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, Number(v)])));
    },
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.shipping, data);
      toast({ title: "Shipping rates saved" });
    },
    onError: (err) => toast({ title: "Couldn't save", description: getErrorMessage(err), variant: "destructive" }),
  });

  return (
    <div className="panel p-5 md:p-7">
      <PanelHeader
        title="Shipping rates"
        note={`Charged per governorate. Orders of ${formatPrice(freeShippingThreshold)} or more always ship free.`}
        action={
          <button type="button" className="btn-shiny px-6 py-2.5" onClick={() => save.mutate()} disabled={save.isPending} data-testid="shipping-save">
            <Check size={15} /> {save.isPending ? "Saving…" : "Save rates"}
          </button>
        }
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {EGYPT_GOVERNORATES.map((gov) => (
          <label key={gov} className="flex items-center justify-between gap-3 border border-ink/10 bg-white/70 px-3 py-2">
            <span className="truncate font-serif text-base" dir="rtl">{gov}</span>
            <span className="flex items-center gap-1.5">
              <input
                type="number"
                min={0}
                aria-label={`Shipping fee for ${gov}`}
                data-testid={`shipping-rate-${EGYPT_GOVERNORATES.indexOf(gov)}`}
                className="field h-9 w-20 px-2 text-center"
                value={draft[gov] ?? 0}
                onChange={(e) => setDraft((d) => ({ ...d, [gov]: Number(e.target.value) }))}
              />
              <span className="font-body text-[0.625rem] text-ink/50">EGP</span>
            </span>
          </label>
        ))}
      </div>
    </div>
  );
};

export default ShippingTab;
