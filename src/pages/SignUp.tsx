import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthCard from "@/components/auth/AuthCard";
import FormError from "@/components/auth/FormError";
import PasswordInput from "@/components/auth/PasswordInput";
import { authApi } from "@/api/auth";
import { getErrorMessage } from "@/lib/api";

const SignUp = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [marketingEmails, setMarketingEmails] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (form.password.length < 8) {
      setError("Your password needs at least 8 characters.");
      return;
    }
    setBusy(true);
    try {
      const { data } = await authApi.signup({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        phone: form.phone.trim() || undefined,
        marketingEmails,
      });
      navigate(`/verify-email?email=${encodeURIComponent(data.email)}`);
    } catch (err) {
      setError(getErrorMessage(err, "We couldn't create your account."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard
      title="Join Shiny"
      subtitle="Create an account for faster checkout."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="text-ink underline decoration-petal decoration-2 underline-offset-4 hover:text-rose">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <FormError message={error} />
        <div>
          <label className="field-label" htmlFor="su-name">Full name</label>
          <input id="su-name" className="field" autoComplete="name" required maxLength={80} value={form.name} onChange={set("name")} />
        </div>
        <div>
          <label className="field-label" htmlFor="su-email">Email</label>
          <input id="su-email" type="email" className="field" autoComplete="email" required maxLength={254} value={form.email} onChange={set("email")} />
        </div>
        <div>
          <label className="field-label" htmlFor="su-phone">Phone (optional)</label>
          <input id="su-phone" type="tel" className="field" autoComplete="tel" dir="ltr" maxLength={30} pattern="[+\d\s\(\)\-]*" value={form.phone} onChange={set("phone")} />
        </div>
        <div>
          <label className="field-label" htmlFor="su-password">Password</label>
          <PasswordInput id="su-password" autoComplete="new-password" required minLength={8} maxLength={128} value={form.password} onChange={set("password")} />
          <p className="mt-1.5 font-body text-[0.6875rem] text-ink/50">At least 8 characters.</p>
        </div>
        <label className="flex cursor-pointer items-start gap-2.5 font-body text-xs leading-relaxed text-ink/75">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 shrink-0 accent-[hsl(var(--rose))]"
            checked={marketingEmails}
            onChange={(e) => setMarketingEmails(e.target.checked)}
            data-testid="signup-marketing"
          />
          Email me when new pieces arrive. You can stop these any time.
        </label>
        <p className="font-body text-[0.6875rem] text-ink/50">We'll email you a 6-digit code to confirm your address.</p>
        <button type="submit" className="btn-shiny w-full" disabled={busy} data-testid="signup-submit">
          {busy ? "Creating account…" : "Create account"}
        </button>
      </form>
    </AuthCard>
  );
};

export default SignUp;
