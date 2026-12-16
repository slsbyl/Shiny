import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthCard from "@/components/auth/AuthCard";
import FormError from "@/components/auth/FormError";
import PasswordInput from "@/components/auth/PasswordInput";
import { authApi } from "@/api/auth";
import { useAuth } from "@/context/AuthContext";
import { getErrorCode, getErrorMessage } from "@/lib/api";

/** Only same-site paths are accepted as a post-login destination (no open redirects). */
const safeRedirect = (value: unknown) => (typeof value === "string" && value.startsWith("/") && !value.startsWith("//") ? value : null);

const Login = () => {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const session = await authApi.login(email.trim(), password);
      signIn(session);
      const from = safeRedirect((location.state as { from?: unknown } | null)?.from);
      const staff = session.user.role === "owner" || session.user.role === "admin";
      navigate(from ?? (staff ? "/owner" : "/"), { replace: true });
    } catch (err) {
      // An unconfirmed account gets a fresh code by email; send the person to enter it.
      if (getErrorCode(err) === "EMAIL_NOT_VERIFIED") {
        navigate(`/verify-email?email=${encodeURIComponent(email.trim().toLowerCase())}`);
        return;
      }
      setError(getErrorMessage(err, "Incorrect email or password."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to your Shiny account."
      footer={
        <>
          New to Shiny?{" "}
          <Link to="/signup" data-testid="login-signup-link" className="text-ink underline decoration-petal decoration-2 underline-offset-4 hover:text-rose">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate={false}>
        <FormError message={error} />
        <div>
          <label className="field-label" htmlFor="login-email">Email</label>
          <input id="login-email" type="email" className="field" autoComplete="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <label className="field-label" htmlFor="login-password">Password</label>
            <Link to="/forgot-password" data-testid="login-forgot-link" className="font-serif text-sm text-ink/60 hover:text-rose">
              Forgot password?
            </Link>
          </div>
          <PasswordInput id="login-password" autoComplete="current-password" required maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button type="submit" className="btn-shiny w-full" disabled={busy} data-testid="login-submit">
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </AuthCard>
  );
};

export default Login;
