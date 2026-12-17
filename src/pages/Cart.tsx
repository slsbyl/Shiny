import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, MailCheck, Minus, PartyPopper, Plus, Trash2 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import PageHeading from "@/components/layout/PageHeading";
import StatusMessage from "@/components/shop/StatusMessage";
import Paw from "@/components/brand/Paw";
import { ordersApi } from "@/api/orders";
import { useAuth } from "@/context/AuthContext";
import { checkoutErrors, normalizePhone, toLatinDigits, type CheckoutFields } from "@/lib/checkoutRules";
import { useCart } from "@/context/CartContext";
import { queryKeys, useShippingInfo } from "@/hooks/useCatalog";
import { useToast } from "@/hooks/use-toast";
import { getErrorCode, getErrorMessage } from "@/lib/api";
import { CodeInput, ResendCode } from "@/components/auth/CodeInput";
import { EGYPT_GOVERNORATES } from "@/lib/constants";
import { colorLabel, formatPrice, shortId } from "@/lib/format";
import { pixel } from "@/lib/metaPixel";
import { cdnProps } from "@/lib/cdnImage";
import { clearLastOrder, readLastOrder, saveLastOrder, type LastOrder } from "@/lib/lastOrder";

const FreeShippingMeter = ({ subtotal, threshold }: { subtotal: number; threshold: number }) => {
  const remaining = Math.max(0, threshold - subtotal);
  const progress = threshold > 0 ? Math.min(1, subtotal / threshold) : 1;
  return (
    <div className="border border-ink/10 bg-blush/40 px-5 py-4">
      <p className="text-center font-serif text-base text-ink">
        {remaining > 0 ? (
          <>
            You're <strong className="font-semibold">{formatPrice(remaining)}</strong> away from free shipping
          </>
        ) : (
          <>Yay — your order ships free! 🐾</>
        )}
      </p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/80">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-petal to-rose"
          initial={{ width: 0 }}
          animate={{ width: `${progress * 100}%` }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
    </div>
  );
};

const PlacedOrderPanel = ({ order, onDone }: { order: LastOrder; onDone: () => void }) => {
  const accountId = useAuth().user?._id ?? null;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const cancel = useMutation({
    mutationFn: () => ordersApi.cancel(order.id, order.cancelToken),
    onSuccess: () => {
      clearLastOrder(accountId);
      queryClient.invalidateQueries({ queryKey: queryKeys.products });
      toast({ title: "Order cancelled", description: "Your order has been cancelled." });
      onDone();
    },
    onError: (error) => toast({ title: "Couldn't cancel", description: getErrorMessage(error), variant: "destructive" }),
  });
  const minutesLeft = Math.max(0, Math.ceil((order.placedAt + 60 * 60 * 1000 - Date.now()) / 60000));

  return (
    <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="mx-auto max-w-lg border border-ink/10 bg-white/80 p-8 text-center shadow-card">
      <motion.div initial={{ rotate: -20, scale: 0 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 12, delay: 0.15 }}>
        <PartyPopper className="mx-auto h-10 w-10 text-rose" strokeWidth={1.3} />
      </motion.div>
      <h2 className="eyebrow mt-5 text-lg tracking-[0.24em] text-ink">Thank you!</h2>
      <p className="mt-3 font-serif text-lg text-ink/80">
        Order <strong data-testid="order-confirmation-id">#{shortId(order.id)}</strong> is confirmed — {formatPrice(order.total)}, cash on delivery. A confirmation email is on
        its way.
      </p>
      <div className="mt-7 flex flex-col items-center gap-3">
        <Link to="/shop" className="btn-shiny" onClick={onDone}>
          Continue shopping
        </Link>
        {minutesLeft > 0 && (
          <button
            type="button"
            className="font-body text-xs text-ink/60 underline underline-offset-4 hover:text-destructive disabled:opacity-50"
            onClick={() => window.confirm("Cancel this order?") && cancel.mutate()}
            data-testid="order-cancel"
            disabled={cancel.isPending}
          >
            {cancel.isPending ? "Cancelling…" : `Changed your mind? Cancel order (${minutesLeft} min left)`}
          </button>
        )}
      </div>
    </motion.div>
  );
};

const Cart = () => {
  const { items, subtotal, updateQuantity, removeItem, clearCart } = useCart();
  const { user } = useAuth();
  const { rates, freeShippingThreshold } = useShippingInfo();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const accountId = user?._id ?? null;
  const [lastOrder, setLastOrder] = useState<LastOrder | null>(() => readLastOrder(accountId));
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<CheckoutFields>({
    customerName: user?.name ?? "",
    email: user?.email ?? "",
    phone: user?.phone ?? "",
    governorate: "",
    area: "",
    street: "",
    building: "",
    floor: "",
    apartment: "",
    landmark: "",
    notes: "",
  });
  /** "details" is the form; "code" asks for the 6-digit code we email to confirm the order. */
  const [step, setStep] = useState<"details" | "code">("details");
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [sendingCode, setSendingCode] = useState(false);
  // A confirmed account ordering to its own email has already proved the address: no code needed.
  const trustedEmail = Boolean(user && user.emailVerified !== false && form.email.trim().toLowerCase() === user.email);

  useEffect(() => {
    if (user) setForm((f) => ({ ...f, customerName: f.customerName || user.name, email: f.email || user.email, phone: f.phone || user.phone || "" }));
  }, [user]);

  // Field checks run on every keystroke; a message shows once the field was left or "Continue" was pressed.
  const errors = checkoutErrors(form);
  const [touched, setTouched] = useState<Set<keyof CheckoutFields>>(() => new Set());
  const [showAllErrors, setShowAllErrors] = useState(false);
  const fieldRefs = useRef<Partial<Record<keyof CheckoutFields, HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null>>>({});
  useEffect(() => {
    // The browser's own validity carries the same message, so it blocks the form and reads it out to screen readers.
    for (const [key, el] of Object.entries(fieldRefs.current)) el?.setCustomValidity(errors[key as keyof CheckoutFields] ?? "");
  });
  const errorFor = (key: keyof CheckoutFields) => ((showAllErrors || touched.has(key)) && errors[key]) || undefined;
  const check = (key: keyof CheckoutFields) => ({
    ref: (el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null) => {
      fieldRefs.current[key] = el;
    },
    onBlur: () => setTouched((t) => new Set(t).add(key)),
    "aria-invalid": Boolean(errorFor(key)),
    "aria-describedby": errorFor(key) ? `co-${key}-error` : undefined,
  });
  const fieldError = (name: keyof CheckoutFields) =>
    errorFor(name) ? (
      <p id={`co-${name}-error`} className="mt-1 font-body text-[0.6875rem] text-destructive" data-testid={`co-${name}-error`}>
        {errorFor(name)}
      </p>
    ) : null;

  const shippingFee = !form.governorate || subtotal >= freeShippingThreshold ? 0 : (rates[form.governorate] ?? 0);

  const placeOrder = useMutation({
    mutationFn: (emailCode?: string) =>
      ordersApi.place({
        customerName: form.customerName.trim(),
        email: form.email.trim(),
        phone: normalizePhone(form.phone) ?? form.phone.trim(),
        governorate: form.governorate,
        addressDetails: {
          area: form.area.trim(),
          street: form.street.trim(),
          building: toLatinDigits(form.building.trim()),
          floor: toLatinDigits(form.floor.trim()) || undefined,
          apartment: toLatinDigits(form.apartment.trim()) || undefined,
          landmark: form.landmark.trim() || undefined,
          notes: form.notes.trim() || undefined,
        },
        items: items.map((line) => ({ productId: line.productId, size: line.size, color: line.color, quantity: line.quantity })),
        emailCode,
      }),
    onSuccess: ({ order, orderId, cancelToken }) => {
      const placed = { id: orderId, cancelToken, total: order.totalAmount, placedAt: Date.now() };
      saveLastOrder(placed, accountId);
      setLastOrder(placed);
      pixel.purchase(items.map((item) => item.productId), order.totalAmount);
      clearCart();
      setShowForm(false);
      setStep("details");
      setCode("");
      setTouched(new Set());
      setShowAllErrors(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.products });
      // The order shows up in "My orders" and the bell right away for signed-in customers.
      queryClient.invalidateQueries({ queryKey: ["orders", "mine"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    onError: (error) => {
      const reason = getErrorCode(error);
      if (reason === "EMAIL_CODE_REQUIRED") return void requestCode();
      if (reason === "CODE_INVALID" || reason === "CODE_EXPIRED") {
        setCode("");
        return setCodeError(getErrorMessage(error));
      }
      toast({ title: "We couldn't place your order", description: getErrorMessage(error), variant: "destructive" });
    },
  });

  /** Emails the order code and moves to the code step. A code sent under a minute ago is still valid. */
  const requestCode = async () => {
    setCodeError(null);
    setSendingCode(true);
    try {
      await ordersApi.sendEmailCode(form.email.trim(), form.customerName.trim());
      setStep("code");
    } catch (error) {
      if (getErrorCode(error) === "CODE_COOLDOWN") setStep("code");
      else toast({ title: "We couldn't send the code", description: getErrorMessage(error), variant: "destructive" });
    } finally {
      setSendingCode(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (Object.keys(errors).length) {
      setShowAllErrors(true);
      return;
    }
    if (!form.governorate) {
      toast({ title: "Choose your governorate", description: "We need it to calculate delivery.", variant: "destructive" });
      return;
    }
    if (trustedEmail) placeOrder.mutate(undefined);
    else requestCode();
  };

  const confirmCode = (value: string) => {
    setCodeError(null);
    if (value.length === 6) placeOrder.mutate(value);
  };

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <>
      <PageHeading title="Your Bag" subtitle="Almost yours" />
      <section className="mx-auto max-w-[1080px] px-5 py-12 md:px-8">
        {lastOrder && items.length === 0 ? (
          <PlacedOrderPanel order={lastOrder} onDone={() => setLastOrder(readLastOrder(accountId))} />
        ) : items.length === 0 ? (
          <StatusMessage
            title="Your bag is empty"
            action={
              <Link to="/shop" className="btn-shiny">
                Shop now
              </Link>
            }
          >
            Timeless pieces are waiting for you.
          </StatusMessage>
        ) : (
          <div className="grid gap-10 lg:grid-cols-[1.5fr_1fr]">
            <ul className="divide-y divide-ink/10 border-y border-ink/10">
              <AnimatePresence initial={false}>
                {items.map((line) => (
                  <motion.li
                    key={`${line.productId}-${line.size}-${line.color}`}
                    data-testid="cart-line"
                    data-product-id={line.productId}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -30, height: 0 }}
                    className="flex gap-4 py-5"
                  >
                    <Link to={`/product/${line.productId}`} className="h-32 w-24 shrink-0 overflow-hidden bg-mist">
                      {line.image && <img {...cdnProps(line.image, 120)} alt={line.productName} className="h-full w-full object-cover" />}
                    </Link>
                    <div className="flex flex-1 flex-col">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <Link to={`/product/${line.productId}`} className="font-serif text-lg font-semibold text-ink hover:text-rose">
                            {line.productName}
                          </Link>
                          <p className="mt-0.5 font-serif text-sm text-ink/60">
                            {[line.size && `Size ${line.size}`, line.color && colorLabel(line.color)].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                        <button type="button" onClick={() => removeItem(line)} className="p-1 text-ink/50 transition-colors hover:text-destructive" aria-label={`Remove ${line.productName}`} data-testid="cart-line-remove">
                          <Trash2 size={16} strokeWidth={1.5} />
                        </button>
                      </div>
                      <div className="mt-auto flex items-center justify-between pt-3">
                        <div className="flex items-center border border-ink/20">
                          <button type="button" className="grid h-9 w-9 place-items-center hover:bg-blush/50" onClick={() => updateQuantity(line, line.quantity - 1)} aria-label="Decrease quantity" data-testid="cart-line-decrease">
                            <Minus size={13} />
                          </button>
                          <span className="w-8 text-center font-serif" data-testid="cart-line-qty">{line.quantity}</span>
                          <button
                            type="button"
                            className="grid h-9 w-9 place-items-center hover:bg-blush/50 disabled:opacity-40"
                            onClick={() => updateQuantity(line, line.quantity + 1)}
                            disabled={line.stock !== undefined && line.quantity >= line.stock}
                            aria-label="Increase quantity"
                            data-testid="cart-line-increase"
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                        <p className="font-serif text-lg font-semibold">{formatPrice(line.price * line.quantity)}</p>
                      </div>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>

            <aside className="h-fit space-y-5 lg:sticky lg:top-28">
              <FreeShippingMeter subtotal={subtotal} threshold={freeShippingThreshold} />

              <div className="border border-ink/10 bg-white/80 p-6 shadow-card">
                <h2 className="eyebrow text-sm tracking-[0.26em]">Summary</h2>
                <dl className="mt-5 space-y-2 font-serif text-base">
                  <div className="flex justify-between">
                    <dt className="text-ink/70">Subtotal</dt>
                    <dd data-testid="cart-subtotal">{formatPrice(subtotal)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-ink/70">Shipping</dt>
                    <dd data-testid="cart-shipping">{subtotal >= freeShippingThreshold ? "Free" : form.governorate ? formatPrice(shippingFee) : "At checkout"}</dd>
                  </div>
                  <div className="flex justify-between border-t border-ink/10 pt-3 text-lg font-semibold">
                    <dt>Total</dt>
                    <dd data-testid="cart-total">{formatPrice(subtotal + shippingFee)}</dd>
                  </div>
                </dl>
                <p className="mt-2 font-body text-[0.6875rem] text-ink/50">Final prices are confirmed when your order is placed.</p>

                {!showForm ? (
                  <button type="button" className="btn-shiny mt-6 w-full" onClick={() => setShowForm(true)} data-testid="cart-checkout">
                    Checkout
                  </button>
                ) : step === "code" ? (
                  <motion.form
                    onSubmit={(e) => {
                      e.preventDefault();
                      confirmCode(code);
                    }}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-6 space-y-4"
                    data-testid="checkout-code-step"
                  >
                    <div className="flex items-start gap-3 border border-petal bg-blush/40 p-4">
                      <MailCheck size={20} className="mt-0.5 shrink-0 text-rose" aria-hidden />
                      <p className="font-body text-xs leading-relaxed text-ink/80">
                        We sent a 6-digit code to <strong dir="ltr" className="text-ink">{form.email.trim()}</strong>. Enter it to confirm your order.
                      </p>
                    </div>
                    {codeError && (
                      <p role="alert" className="border border-destructive/30 bg-destructive/5 px-3 py-2 font-body text-xs text-destructive" data-testid="checkout-code-error">
                        {codeError}
                      </p>
                    )}
                    <div>
                      <label className="field-label" htmlFor="co-code">Code</label>
                      <CodeInput
                        id="co-code"
                        data-testid="checkout-code"
                        autoFocus
                        value={code}
                        disabled={placeOrder.isPending}
                        onChange={(value) => {
                          setCode(value);
                          confirmCode(value);
                        }}
                      />
                    </div>
                    <button type="submit" className="btn-shiny w-full" disabled={placeOrder.isPending || code.length !== 6} data-testid="checkout-confirm">
                      {placeOrder.isPending ? "Placing order…" : `Confirm order · ${formatPrice(subtotal + shippingFee)}`}
                    </button>
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          setStep("details");
                          setCodeError(null);
                        }}
                        className="flex items-center gap-1 font-body text-xs text-ink/70 hover:text-rose"
                      >
                        <ArrowLeft size={13} /> Edit details
                      </button>
                      <ResendCode
                        testId="checkout-resend"
                        onResend={async () => {
                          setCodeError(null);
                          try {
                            await ordersApi.sendEmailCode(form.email.trim(), form.customerName.trim());
                          } catch (error) {
                            setCodeError(getErrorMessage(error));
                            throw error;
                          }
                        }}
                      />
                    </div>
                  </motion.form>
                ) : (
                  <motion.form onSubmit={submit} onInvalidCapture={() => setShowAllErrors(true)} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="mt-6 space-y-3.5 overflow-hidden">
                    <div>
                      <label className="field-label" htmlFor="co-name">Full name</label>
                      <input id="co-name" className="field" required maxLength={100} autoComplete="name" placeholder="First and last name" value={form.customerName} onChange={set("customerName")} {...check("customerName")} />
                      {fieldError("customerName")}
                    </div>
                    <div>
                      <label className="field-label" htmlFor="co-email">Email</label>
                      <input id="co-email" type="email" className="field" required maxLength={254} autoComplete="email" dir="ltr" placeholder="name@example.com" value={form.email} onChange={set("email")} {...check("email")} />
                      {fieldError("email")}
                    </div>
                    <div>
                      <label className="field-label" htmlFor="co-phone">Mobile number</label>
                      <input id="co-phone" type="tel" inputMode="tel" className="field" required maxLength={20} autoComplete="tel" dir="ltr" placeholder="01XXXXXXXXX" value={form.phone} onChange={set("phone")} {...check("phone")} />
                      {fieldError("phone")}
                    </div>
                    <div>
                      <label className="field-label" htmlFor="co-gov">Governorate</label>
                      <select id="co-gov" className="field" required value={form.governorate} onChange={set("governorate")} {...check("governorate")}>
                        <option value="">Choose…</option>
                        {EGYPT_GOVERNORATES.map((gov) => (
                          <option key={gov} value={gov}>
                            {gov}
                          </option>
                        ))}
                      </select>
                      {fieldError("governorate")}
                    </div>
                    <fieldset className="space-y-3.5 border-t border-ink/10 pt-3.5">
                      <legend className="eyebrow mb-1 text-[0.6rem] tracking-[0.22em] text-ink/70">Delivery address</legend>
                      <div>
                        <label className="field-label" htmlFor="co-area">City / area</label>
                        <input id="co-area" className="field" required maxLength={100} autoComplete="address-level2" placeholder="e.g. Nasr City, Zamalek" value={form.area} onChange={set("area")} {...check("area")} />
                        {fieldError("area")}
                      </div>
                      <div>
                        <label className="field-label" htmlFor="co-street">Street</label>
                        <input id="co-street" className="field" required maxLength={150} autoComplete="address-line1" placeholder="Street name or number" value={form.street} onChange={set("street")} {...check("street")} />
                        {fieldError("street")}
                      </div>
                      <div className="grid grid-cols-3 gap-2.5">
                        <div>
                          <label className="field-label" htmlFor="co-building">Building</label>
                          <input id="co-building" className="field" required maxLength={6} inputMode="numeric" dir="ltr" placeholder="12" value={form.building} onChange={set("building")} {...check("building")} />
                          {fieldError("building")}
                        </div>
                        <div>
                          <label className="field-label" htmlFor="co-floor">Floor</label>
                          <input id="co-floor" className="field" maxLength={6} inputMode="numeric" dir="ltr" placeholder="0 = ground" value={form.floor} onChange={set("floor")} {...check("floor")} />
                          {fieldError("floor")}
                        </div>
                        <div>
                          <label className="field-label" htmlFor="co-apartment">Apartment</label>
                          <input id="co-apartment" className="field" maxLength={5} inputMode="numeric" dir="ltr" placeholder="Optional" value={form.apartment} onChange={set("apartment")} {...check("apartment")} />
                          {fieldError("apartment")}
                        </div>
                      </div>
                      <div>
                        <label className="field-label" htmlFor="co-landmark">Landmark (optional)</label>
                        <input id="co-landmark" className="field" maxLength={150} placeholder="Near a mosque, school, pharmacy…" value={form.landmark} onChange={set("landmark")} />
                      </div>
                      <div>
                        <label className="field-label" htmlFor="co-notes">Notes for the courier (optional)</label>
                        <textarea id="co-notes" className="field h-16 resize-none py-2.5" maxLength={300} placeholder="Best time to call, gate code…" value={form.notes} onChange={set("notes")} />
                      </div>
                    </fieldset>
                    <button type="submit" className="btn-shiny w-full" disabled={placeOrder.isPending || sendingCode} data-testid="checkout-submit">
                      {placeOrder.isPending
                        ? "Placing order…"
                        : sendingCode
                          ? "Sending code…"
                          : trustedEmail
                            ? `Place order · ${formatPrice(subtotal + shippingFee)}`
                            : "Continue"}
                    </button>
                    {!trustedEmail && (
                      <p className="text-center font-body text-[0.6875rem] text-ink/50">We'll email you a 6-digit code to confirm your order.</p>
                    )}
                    <p className="flex items-center justify-center gap-2 font-serif text-sm text-ink/60">
                      <Paw className="h-3.5 w-3.5 text-rose" /> Cash on delivery
                    </p>
                  </motion.form>
                )}
              </div>
            </aside>
          </div>
        )}
      </section>
    </>
  );
};

export default Cart;
