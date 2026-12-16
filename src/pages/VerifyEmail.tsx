import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import AuthCard from "@/components/auth/AuthCard";
import FormError from "@/components/auth/FormError";
import { CodeInput, ResendCode } from "@/components/auth/CodeInput";
import { authApi } from "@/api/auth";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { getErrorMessage } from "@/lib/api";

/** Step two of sign-up: the 6-digit code from the email confirms the address and signs the person in. */
const VerifyEmail = () => {
  const { signIn } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const email = (params.get("email") ?? "").trim().toLowerCase();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => input.current?.focus(), []);

  const confirm = async (value: string) => {
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const session = await authApi.verifyEmail(email, value);
      signIn(session);
      toast({ title: `Welcome to Shiny, ${session.user.name.split(" ")[0]}!`, description: "Your email is confirmed." });
      navigate("/", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "That code didn't work."));
      setCode("");
      input.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (code.length === 6) confirm(code);
  };

  if (!email) {
    return (
      <AuthCard title="Confirm your email" subtitle="Start by creating your account.">
        <Link to="/signup" className="btn-shiny w-full">Create an account</Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Check your email"
      subtitle="We sent a 6-digit code to"
      footer={
        <>
          Wrong email?{" "}
          <Link to="/signup" className="text-ink underline decoration-petal decoration-2 underline-offset-4 hover:text-rose">
            Start again
          </Link>
        </>
      }
    >
      <p className="-mt-3 mb-5 text-center font-body text-sm font-bold text-ink" dir="ltr" data-testid="verify-email-address">
        {email}
      </p>
      <form onSubmit={submit} className="space-y-4">
        <FormError message={error} />
        {info && (
          <p role="status" className="border border-emerald-200 bg-emerald-50 px-3 py-2 font-body text-xs text-emerald-800">
            {info}
          </p>
        )}
        <div>
          <label className="field-label" htmlFor="verify-code">Code</label>
          <CodeInput
            id="verify-code"
            ref={input}
            data-testid="verify-code"
            value={code}
            disabled={busy}
            onChange={(value) => {
              setCode(value);
              if (value.length === 6) confirm(value);
            }}
          />
          <p className="mt-1.5 font-body text-[0.6875rem] text-ink/50">The code works for 10 minutes. Check your spam folder if you can't see it.</p>
        </div>
        <button type="submit" className="btn-shiny w-full" disabled={busy || code.length !== 6} data-testid="verify-submit">
          {busy ? "Checking…" : "Confirm email"}
        </button>
        <div className="text-center">
          <ResendCode
            testId="verify-resend"
            onResend={async () => {
              setError(null);
              try {
                setInfo(await authApi.resendCode(email));
              } catch (err) {
                setError(getErrorMessage(err));
                throw err;
              }
            }}
          />
        </div>
      </form>
    </AuthCard>
  );
};

export default VerifyEmail;
