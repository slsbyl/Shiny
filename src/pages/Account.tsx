import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Heart, LayoutDashboard, LogOut, ShoppingBag, Sparkles } from "lucide-react";
import PageHeading from "@/components/layout/PageHeading";
import Reveal from "@/components/motion/Reveal";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { authApi } from "@/api/auth";
import { ordersApi } from "@/api/orders";
import { useToast } from "@/hooks/use-toast";
import { getErrorMessage } from "@/lib/api";
import { queryKeys, useProducts } from "@/hooks/useCatalog";
import { orderStatusInfo } from "@/lib/constants";
import { formatDate, formatPrice, shortId } from "@/lib/format";
import { cn } from "@/lib/utils";
import { cdnProps } from "@/lib/cdnImage";
import type { Order } from "@/types";

const OrderRow = ({ order, photoById }: { order: Order; photoById: Map<string, string | undefined> }) => {
  const status = orderStatusInfo(order.status);
  const pieces = order.items.reduce((sum, item) => sum + item.quantity, 0);
  return (
    <li className="flex items-center gap-5 border-b border-ink/10 py-4 last:border-0" data-testid="my-order">
      <div className="flex -space-x-3">
        {order.items.slice(0, 3).map((item, i) => {
          // Orders do not copy uploaded photos, so fall back to the catalogue image.
          const photo = item.image || photoById.get(item.productId);
          return photo ? (
            <img key={i} {...cdnProps(photo, 60)} alt="" className="h-14 w-11 rounded-sm border-2 border-paper object-cover" />
          ) : (
            <span key={i} className="h-14 w-11 rounded-sm border-2 border-paper bg-blush" />
          );
        })}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-serif text-lg font-semibold text-ink">
          Order #{shortId(order._id)}
          <span className="ml-3 font-body text-[0.72rem] font-normal text-ink/50">{formatDate(order.createdAt ?? order.date)}</span>
        </p>
        <p className="truncate font-serif text-base text-ink/65">
          {pieces} piece{pieces === 1 ? "" : "s"} · {order.items.map((item) => item.productName).join(", ")}
        </p>
      </div>
      <p className="font-serif text-lg text-ink">{formatPrice(order.totalAmount)}</p>
      <span className={cn("rounded-full border px-3 py-1 font-body text-[0.68rem] font-semibold", status.tone)} data-testid="my-order-status">
        {status.label}
      </span>
    </li>
  );
};

/** Lets the customer turn "new in" emails on or off; order emails are always sent. */
const EmailPreferences = () => {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  if (!user) return null;
  const on = user.marketingEmails === true;
  return (
    <label className="mt-6 flex cursor-pointer items-center justify-between gap-4 border border-ink/10 bg-white/70 px-7 py-5">
      <span>
        <span className="eyebrow block text-[0.72rem] tracking-[0.24em]">New arrivals by email</span>
        <span className="font-serif text-base text-ink/65">Be the first to hear when a new piece lands.</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-checked={on}
        className="h-5 w-5 shrink-0 accent-[hsl(var(--rose))]"
        data-testid="account-marketing"
        checked={on}
        disabled={busy}
        onChange={async (e) => {
          // Read the new value now: after the await React has put the controlled box back to the old value.
          const next = e.target.checked;
          setBusy(true);
          try {
            await authApi.setMarketingEmails(next);
            await refreshUser();
            toast({ title: next ? "You're on the list" : "No more new-arrival emails" });
          } catch (err) {
            toast({ title: "Couldn't save", description: getErrorMessage(err), variant: "destructive" });
          } finally {
            setBusy(false);
          }
        }}
      />
    </label>
  );
};

const Account = () => {
  const { user, isStaff, signOut } = useAuth();
  const { itemCount } = useCart();
  const { ids } = useWishlist();
  const navigate = useNavigate();
  const orders = useQuery({
    queryKey: queryKeys.myOrders(user?._id ?? ""),
    queryFn: ordersApi.mine,
    enabled: Boolean(user),
  });
  const { data: products = [] } = useProducts();
  const photoById = new Map(products.map((product) => [product._id, product.image]));
  if (!user) return null;

  const tiles = [
    { to: "/wishlist", label: "Wishlist", note: `${ids.length} saved`, Icon: Heart },
    { to: "/cart", label: "Your bag", note: `${itemCount} item${itemCount === 1 ? "" : "s"}`, Icon: ShoppingBag },
    { to: "/virtual-try-on", label: "Try-on studio", note: "See it on you", Icon: Sparkles },
    ...(isStaff ? [{ to: "/owner", label: "Dashboard", note: "Manage the store", Icon: LayoutDashboard }] : []),
  ];

  return (
    <>
      <PageHeading title={`Hello, ${user.name.split(" ")[0]}`} subtitle={user.email} />
      <section className="mx-auto max-w-[900px] px-5 py-12">
        <div className="grid gap-4 sm:grid-cols-2">
          {tiles.map(({ to, label, note, Icon }, i) => (
            <Reveal key={to} delay={i * 0.08}>
              <Link to={to} className="group flex items-center gap-5 border border-ink/10 bg-white/70 p-6 transition-all duration-300 hover:-translate-y-0.5 hover:border-petal-deep hover:shadow-card">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-blush transition-transform duration-300 group-hover:scale-110">
                  <Icon size={20} strokeWidth={1.4} />
                </span>
                <span>
                  <span className="eyebrow block text-[0.72rem] tracking-[0.24em]">{label}</span>
                  <span className="font-serif text-base text-ink/65">{note}</span>
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
        <div className="mt-12 border border-ink/10 bg-white/70 px-7 py-6" data-testid="my-orders">
          <h2 className="eyebrow text-[0.8rem] tracking-[0.28em]">My orders</h2>
          {orders.isLoading ? (
            <p className="mt-4 font-serif text-base text-ink/55">Loading your orders…</p>
          ) : orders.isError ? (
            <p className="mt-4 font-serif text-base text-rose">Your orders could not be loaded.</p>
          ) : orders.data?.length ? (
            <ul className="mt-2">
              {orders.data.map((order) => (
                <OrderRow key={order._id} order={order} photoById={photoById} />
              ))}
            </ul>
          ) : (
            <p className="mt-4 font-serif text-base text-ink/60">
              No orders yet.{" "}
              <Link to="/shop" className="text-ink underline decoration-petal-deep underline-offset-4 hover:text-rose">
                Start shopping
              </Link>
            </p>
          )}
        </div>

        <EmailPreferences />

        <button
          type="button"
          onClick={() => {
            signOut();
            navigate("/", { replace: true });
          }}
          className="btn-outline-shiny mx-auto mt-10 flex"
          data-testid="account-sign-out"
        >
          <LogOut size={15} /> Sign out
        </button>
      </section>
    </>
  );
};

export default Account;
