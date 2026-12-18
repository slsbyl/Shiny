import { useMemo } from "react";
import { Trash2 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import PanelHeader from "@/components/dashboard/PanelHeader";
import StatusMessage from "@/components/shop/StatusMessage";
import { ordersApi } from "@/api/orders";
import { queryKeys, useProducts } from "@/hooks/useCatalog";
import { useToast } from "@/hooks/use-toast";
import { getErrorMessage } from "@/lib/api";
import { ORDER_STATUSES, isCancelled, orderStatusInfo } from "@/lib/constants";
import { colorLabel, formatDate, formatPrice, shortId, swatchColor } from "@/lib/format";
import { cn } from "@/lib/utils";
import { cdnProps } from "@/lib/cdnImage";
import type { Order } from "@/types";

const OrdersTab = ({ orders }: { orders: Order[] }) => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  // Orders don't copy embedded photos, so thumbnails come from the live catalogue.
  const { data: products } = useProducts();
  const photoById = useMemo(() => new Map((products ?? []).map((product) => [product._id, product.image])), [products]);
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.orders });
    queryClient.invalidateQueries({ queryKey: queryKeys.products });
    queryClient.invalidateQueries({ queryKey: ["analytics"] });
  };

  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => ordersApi.setStatus(id, status),
    onSuccess: (order) => {
      refresh();
      toast({ title: `Order #${shortId(order._id)} → ${orderStatusInfo(order.status).label}` });
    },
    onError: (err) => toast({ title: "Couldn't update the order", description: getErrorMessage(err), variant: "destructive" }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => ordersApi.remove(id),
    onSuccess: () => {
      refresh();
      toast({ title: "Order deleted" });
    },
    onError: (err) => toast({ title: "Couldn't delete", description: getErrorMessage(err), variant: "destructive" }),
  });

  return (
    <div className="panel p-5 md:p-7">
      <PanelHeader title="Customer orders" note={`${orders.length} orders · cancelling an order returns its stock`} />
      {orders.length === 0 ? (
        <StatusMessage title="No orders yet">New orders will appear here.</StatusMessage>
      ) : (
        <ul className="space-y-4">
          {orders.map((order) => {
            const status = orderStatusInfo(order.status);
            const cancelled = isCancelled(order.status);
            return (
              <li key={order._id} data-testid="owner-order" data-order-id={order._id} className={cn("relative min-w-0 border border-ink/10 bg-white/70 p-4 md:p-5", cancelled && "opacity-70")}>
                <span className="absolute inset-y-0 left-0 w-1 bg-petal" aria-hidden />
                <div className="flex flex-col gap-3 border-b border-ink/10 pb-4 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="font-display text-lg">Order #{shortId(order._id)}</p>
                    <p className="font-body text-xs text-ink/50">{formatDate(order.createdAt ?? order.date)}</p>
                  </div>
                  {/* On a phone the controls wrap onto two lines instead of running off the card. */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <span className={cn("shrink-0 rounded-full border px-3 py-1 font-body text-[0.6875rem] font-bold", status.tone)}>{status.label}</span>
                    <select
                      aria-label="Change status"
                      data-testid="owner-order-status"
                      className="field h-9 w-auto py-0 text-xs"
                      value={status.value}
                      disabled={cancelled || setStatus.isPending}
                      onChange={(e) => {
                        const next = e.target.value;
                        if (next === "ملغي" && !window.confirm("Cancel this order and return its stock?")) return;
                        setStatus.mutate({ id: order._id, status: next });
                      }}
                    >
                      {ORDER_STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                    <p className="whitespace-nowrap font-serif text-xl font-semibold">{formatPrice(order.totalAmount)}</p>
                    <button
                      type="button"
                      className="ml-auto p-2 text-ink/40 hover:text-destructive md:ml-0"
                      aria-label="Delete order"
                      data-testid="owner-order-delete"
                      onClick={() => window.confirm("Delete this order permanently?") && remove.mutate(order._id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
                <div className="mt-4 grid min-w-0 gap-6 md:grid-cols-2">
                  <dl className="min-w-0 space-y-1 font-serif text-base">
                    {[
                      ["Name", order.customerName],
                      ["Phone", order.phone],
                      ["Email", order.email],
                      ["Governorate", order.governorate],
                      ["Area", order.addressDetails?.area],
                      ["Address", order.addressDetails ? [order.addressDetails.street, `Building ${order.addressDetails.building}`].join(", ") : order.address],
                      ["Floor / apt", order.addressDetails && [order.addressDetails.floor && `Floor ${order.addressDetails.floor}`, order.addressDetails.apartment && `Apt ${order.addressDetails.apartment}`].filter(Boolean).join(" · ")],
                      ["Landmark", order.addressDetails?.landmark],
                      ["Notes", order.addressDetails?.notes],
                      ["Shipping", order.shippingFee ? formatPrice(order.shippingFee) : "Free"],
                    ].map(([label, value]) =>
                      value ? (
                        <div key={label} className="flex gap-3">
                          <dt className="w-24 shrink-0 text-ink/50 md:w-28">{label}</dt>
                          {/* min-w-0 + anywhere: long emails and addresses break inside the card. */}
                          <dd className="min-w-0 flex-1 [overflow-wrap:anywhere]" dir="auto">{value}</dd>
                        </div>
                      ) : null,
                    )}
                  </dl>
                  <ul className="min-w-0 space-y-2">
                    {order.items.map((item, i) => (
                      <li key={i} className="flex items-center gap-3 bg-paper p-2">
                        <div className="h-12 w-10 shrink-0 bg-mist">{(item.image || photoById.get(item.productId)) && (
                            <img {...cdnProps(item.image || photoById.get(item.productId), 80)} alt="" loading="lazy" className="h-full w-full object-cover" />
                          )}</div>
                        <div className="min-w-0 flex-1">
                          <p className="font-serif text-base font-semibold [overflow-wrap:anywhere]">{item.productName}</p>
                          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-body text-[0.6875rem] text-ink/55">
                            {item.size && <span>Size {item.size}</span>}
                            {item.color && (
                              <span className="flex items-center gap-1">
                                <span className="h-3 w-3 rounded-full border border-ink/20" style={{ backgroundColor: swatchColor(item.color) }} />
                                {colorLabel(item.color)}
                              </span>
                            )}
                            <span>× {item.quantity}</span>
                          </p>
                        </div>
                        <p className="shrink-0 whitespace-nowrap font-serif text-base">{formatPrice(item.price * item.quantity)}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default OrdersTab;
