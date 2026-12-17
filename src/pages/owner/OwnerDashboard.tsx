import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, BarChart3, Clock, Package, ShoppingBag, Truck } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import StatCard from "@/components/dashboard/StatCard";
import PageHeading from "@/components/layout/PageHeading";
import PageLoader from "@/components/layout/PageLoader";
import { ordersApi } from "@/api/orders";
import { productsApi } from "@/api/products";
import { useAuth } from "@/context/AuthContext";
import { queryKeys } from "@/hooks/useCatalog";
import { orderStatusInfo } from "@/lib/constants";
import { cn } from "@/lib/utils";
import AnalyticsTab from "./AnalyticsTab";
import ProductsTab from "./ProductsTab";
import OrdersTab from "./OrdersTab";
import ShippingTab from "./ShippingTab";

type Tab = "analytics" | "products" | "orders" | "shipping";

const TABS: { id: Tab; label: string; Icon: typeof Package }[] = [
  { id: "analytics", label: "Analytics", Icon: BarChart3 },
  { id: "products", label: "Products", Icon: Package },
  { id: "orders", label: "Orders", Icon: ShoppingBag },
  { id: "shipping", label: "Shipping", Icon: Truck },
];

const LOW_STOCK = 5;

const OwnerDashboard = () => {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>("analytics");
  // The staff list carries each product's cost price, which the public catalogue never includes.
  const products = useQuery({ queryKey: queryKeys.staffProducts, queryFn: productsApi.manage });
  const orders = useQuery({ queryKey: queryKeys.orders, queryFn: ordersApi.list });

  const loading = [products, orders].some((q) => q.isLoading);
  const productList = products.data ?? [];
  const orderList = orders.data ?? [];
  const toPrepare = orderList.filter((o) => ["Pending", "Being prepared"].includes(orderStatusInfo(o.status).label)).length;
  const lowStock = productList.filter((p) => p.stock <= LOW_STOCK).length;

  return (
    <>
      <PageHeading title="Dashboard" subtitle={`Welcome back, ${user?.name.split(" ")[0] ?? ""}`} />
      <section className="mx-auto max-w-[1240px] px-4 py-10 md:px-8">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard index={0} label="Orders to prepare" value={String(toPrepare)} icon={<Clock size={17} />} />
          <StatCard index={1} label="All orders" value={String(orderList.length)} icon={<ShoppingBag size={17} />} />
          <StatCard index={2} label="Products" value={String(productList.length)} icon={<Package size={17} />} />
          <StatCard
            index={3}
            label={`Low stock (${LOW_STOCK} or fewer)`}
            value={String(lowStock)}
            icon={<AlertTriangle size={17} />}
            tone={lowStock ? "bg-amber-100 text-amber-800" : undefined}
          />
        </div>

        <div className="scrollbar-hide my-8 flex gap-1 overflow-x-auto border-b border-ink/10" role="tablist">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              data-testid={`owner-tab-${id}`}
              className={cn(
                "relative flex items-center gap-2 whitespace-nowrap px-4 py-3 font-display text-[0.66rem] uppercase tracking-[0.2em] transition-colors",
                tab === id ? "text-ink" : "text-ink/50 hover:text-ink",
              )}
            >
              <Icon size={15} strokeWidth={1.5} /> {label}
              {tab === id && <motion.span layoutId="owner-tab" className="absolute inset-x-2 -bottom-px h-0.5 bg-rose" />}
            </button>
          ))}
        </div>

        {loading ? (
          <PageLoader />
        ) : (
          <AnimatePresence mode="wait">
            <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }}>
              {tab === "analytics" && <AnalyticsTab orders={orderList} products={productList} />}
              {tab === "products" && <ProductsTab products={productList} />}
              {tab === "orders" && <OrdersTab orders={orderList} />}
              {tab === "shipping" && <ShippingTab />}
            </motion.div>
          </AnimatePresence>
        )}
      </section>
    </>
  );
};

export default OwnerDashboard;
