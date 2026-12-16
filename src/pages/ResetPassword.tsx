import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import AuthCard from "@/components/auth/AuthCard";
import FormError from "@/components/auth/FormError";
import PasswordInput from "@/components/auth/PasswordInput";
import { authApi } from "@/api/auth";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { getErrorMessage } from "@/lib/api";

const ResetPassword = () => {
  const { token = "" } = useParams();
  const { signIn } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const validLink = /^[a-f0-9]{64}$/.test(token);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (password.length < 8) return setError("Your password needs at least 8 characters.");
    if (password !== confirm) return setError("The passwords don't match.");
    setBusy(true);
    try {
      signIn(await authApi.resetPassword(token, password, confirm));
      toast({ title: "Password updated", description: "You're signed in with your new password." });
      navigate("/", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "This reset link is invalid or has expired."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard
      title="New password"
      subtitle="Choose a password you haven't used before."
      footer={
        <Link to="/forgot-password" className="text-ink underline decoration-petal decoration-2 underline-offset-4 hover:text-rose">
          Request a new link
        </Link>
      }
    >
      {!validLink ? (
        <FormError message="This reset link is invalid. Please request a new one." />
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <FormError message={error} />
          <div>
            <label className="field-label" htmlFor="rp-password">New password</label>
            <PasswordInput id="rp-password" autoComplete="new-password" required minLength={8} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="rp-confirm">Confirm password</label>
            <PasswordInput id="rp-confirm" autoComplete="new-password" required minLength={8} maxLength={128} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </div>
          <button type="submit" className="btn-shiny w-full" disabled={busy} data-testid="reset-submit">
            {busy ? "Saving…" : "Save password"}
          </button>
        </form>
      )}
    </AuthCard>
  );
};

export default ResetPassword;
