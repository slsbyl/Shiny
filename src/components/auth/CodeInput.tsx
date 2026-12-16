import { forwardRef, useEffect, useState, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & {
  value: string;
  onChange: (value: string) => void;
};

/**
 * One field for the 6-digit email code. A single input (not six boxes) works with screen readers,
 * paste, and the phone keyboard's "code from Messages/Mail" suggestion.
 */
export const CodeInput = forwardRef<HTMLInputElement, Props>(({ value, onChange, className, ...props }, ref) => (
  <input
    ref={ref}
    type="text"
    inputMode="numeric"
    autoComplete="one-time-code"
    pattern="\d{6}"
    maxLength={6}
    dir="ltr"
    spellCheck={false}
    value={value}
    onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
    placeholder="••••••"
    className={cn("field text-center font-body text-2xl font-bold tracking-[0.6em] placeholder:tracking-[0.6em] placeholder:text-ink/25", className)}
    {...props}
  />
));
CodeInput.displayName = "CodeInput";

/** "Send a new code" with a countdown, matching the server's one-minute wait between codes. */
export const ResendCode = ({ onResend, wait = 60, testId }: { onResend: () => Promise<unknown>; wait?: number; testId?: string }) => {
  const [left, setLeft] = useState(wait);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (left <= 0) return;
    const timer = window.setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [left]);

  return (
    <button
      type="button"
      data-testid={testId}
      disabled={left > 0 || busy}
      onClick={async () => {
        setBusy(true);
        try {
          await onResend();
          setLeft(wait);
        } finally {
          setBusy(false);
        }
      }}
      className="font-body text-xs text-ink/70 underline decoration-petal decoration-2 underline-offset-4 hover:text-rose disabled:cursor-not-allowed disabled:no-underline disabled:opacity-60"
    >
      {left > 0 ? `Send a new code in ${left}s` : busy ? "Sending…" : "Send a new code"}
    </button>
  );
};
