import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, Menu, ShoppingBag, Sparkles, User, X } from "lucide-react";
import Logo from "@/components/brand/Logo";
import NotificationBell from "@/components/layout/NotificationBell";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "@/lib/navigation";


// 44px touch targets on phones (WCAG / platform guidance), a little roomier on desktop.
const iconButton =
  "relative grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink transition-colors duration-300 hover:bg-blush/60 focus-visible:bg-blush/60 lg:h-12 lg:w-12";
const iconSize = "h-[22px] w-[22px] lg:h-6 lg:w-6";

const CartBadge = ({ count }: { count: number }) => {
  // Re-key on change so the badge "bumps" every time something is added.
  if (count === 0) return null;
  return (
    <span
      key={count}
      data-testid="cart-count"
      className="absolute -right-0.5 -top-0.5 grid h-[1.125rem] min-w-[1.125rem] animate-bump place-items-center rounded-full bg-rose px-1 font-body text-[0.625rem] font-bold leading-none text-white"
    >
      {count > 99 ? "99+" : count}
    </span>
  );
};

const Header = () => {
  const { itemCount } = useCart();
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const params = new URLSearchParams(location.search);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.search]);

  return (
    <header
      className={cn(
        "leopard-paper sticky top-0 z-50 border-b border-ink/15 transition-shadow duration-500",
        scrolled && "shadow-soft",
      )}
    >
      <div className="relative mx-auto flex h-[76px] max-w-[1480px] items-center px-2 md:h-[92px] md:px-8 lg:h-[120px] lg:px-[6.5%]">
        {/* Phones: menu button on the left, logo centred. */}
        <button
          type="button"
          className={cn(iconButton, "md:hidden")}
          onClick={() => setMenuOpen((open) => !open)}
          data-testid="header-menu-toggle"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
        >
          {menuOpen ? <X className={iconSize} strokeWidth={1.5} /> : <Menu className={iconSize} strokeWidth={1.5} />}
        </button>

        {/* Nudged down a little: the tail of the "S" otherwise sits against the top edge. */}
        <div className="absolute left-1/2 -translate-x-1/2 pt-2 md:static md:translate-x-0 lg:pt-3">
          <Logo className="w-[92px] md:w-[124px] lg:w-[160px]" />
        </div>

        <nav aria-label="Main" className="ml-8 hidden items-center gap-7 md:flex lg:ml-[5.5%] lg:gap-[3.2vw]">
          {NAV_ITEMS.map((item) => {
            const active = location.pathname === "/shop" && item.match(params);
            return (
              <Link
                key={item.label}
                data-testid={`nav-${item.label.toLowerCase().replace(/\s+/g, "-")}`}
                to={item.to}
                className={cn(
                  "group relative whitespace-nowrap py-2 font-display text-[0.78rem] uppercase tracking-[0.2em] text-ink transition-colors lg:text-[clamp(0.85rem,1.1vw,1.05rem)]",
                  active ? "text-ink" : "text-ink/85 hover:text-ink",
                )}
              >
                {item.label}
                <span
                  className={cn(
                    "absolute -bottom-0.5 left-0 h-px w-full origin-left bg-ink transition-transform duration-500 ease-out",
                    active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100",
                  )}
                />
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center md:gap-1 lg:gap-3">
          {isAuthenticated && (
            <NotificationBell buttonClassName={iconButton} iconClassName={iconSize} />
          )}
          <Link to={isAuthenticated ? "/account" : "/login"} data-testid="header-account" className={cn(iconButton, "hidden sm:grid")} aria-label={isAuthenticated ? "My account" : "Sign in"}>
            <User size={22} strokeWidth={1.5} className={iconSize} />
          </Link>
          <Link to="/cart" data-testid="header-cart" className={iconButton} aria-label={`Shopping bag, ${itemCount} items`}>
            <ShoppingBag size={22} strokeWidth={1.5} className={iconSize} />
            <CartBadge count={itemCount} />
          </Link>
        </div>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.nav
            id="mobile-menu"
            key="menu"
            aria-label="Menu"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="overflow-hidden border-t border-ink/10 bg-paper md:hidden"
          >
            <ul className="px-5 pb-4 pt-1">
              {NAV_ITEMS.map((item) => (
                <li key={item.label}>
                  <Link to={item.to} className="flex min-h-[48px] items-center border-b border-ink/10 font-display text-sm uppercase tracking-[0.22em] text-ink">
                    {item.label}
                  </Link>
                </li>
              ))}
              {[
                { label: "Wishlist", to: "/wishlist", Icon: Heart },
                { label: "Virtual try-on", to: "/virtual-try-on", Icon: Sparkles },
                { label: isAuthenticated ? "My account" : "Sign in", to: isAuthenticated ? "/account" : "/login", Icon: User },
              ].map(({ label, to, Icon }) => (
                <li key={to}>
                  <Link to={to} className="flex min-h-[48px] items-center gap-3 border-b border-ink/10 font-body text-[0.95rem] text-ink/80 last:border-0">
                    <Icon size={18} strokeWidth={1.5} /> {label}
                  </Link>
                </li>
              ))}
            </ul>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
};

export default Header;
