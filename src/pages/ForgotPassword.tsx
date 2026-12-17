import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { MailCheck } from "lucide-react";
import AuthCard from "@/components/auth/AuthCard";
import FormError from "@/components/auth/FormError";
import { authApi } from "@/api/auth";
import { getErrorMessage } from "@/lib/api";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      setSent(await authApi.forgotPassword(email.trim()));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard
      title="Reset password"
      subtitle="We'll email you a link to choose a new one."
      footer={
        <Link to="/login" data-testid="forgot-back-link" className="text-ink underline decoration-petal decoration-2 underline-offset-4 hover:text-rose">
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <div className="text-center" role="status" data-testid="forgot-sent">
          <MailCheck className="mx-auto h-10 w-10 text-rose" strokeWidth={1.3} />
          <p className="mt-4 font-serif text-lg text-ink/80">{sent}</p>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <FormError message={error} />
          <div>
            <label className="field-label" htmlFor="fp-email">Email</label>
            <input id="fp-email" type="email" className="field" autoComplete="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <button type="submit" className="btn-shiny w-full" disabled={busy} data-testid="forgot-submit">
            {busy ? "Sending…" : "Send reset link"}
          </button>
        </form>
      )}
    </AuthCard>
  );
};

export default ForgotPassword;
