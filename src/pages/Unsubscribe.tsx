import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AuthCard from "@/components/auth/AuthCard";
import { authApi } from "@/api/auth";
import { isAxiosError } from "axios";
import { getErrorMessage } from "@/lib/api";

const INVALID_LINK = "This unsubscribe link is not valid.";

/** Opened from the link at the bottom of "new in" emails; works without signing in. */
const Unsubscribe = () => {
  const [params] = useSearchParams();
  const [state, setState] = useState<{ status: "working" | "done" | "error"; message: string }>({ status: "working", message: "" });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const u = params.get("u") ?? "";
    const t = params.get("t") ?? "";
    authApi
      .unsubscribe(u, t)
      .then((message) => setState({ status: "done", message }))
      .catch((err) =>
        setState({
          status: "error",
          // A damaged link fails validation (400): show the plain message, not the field-by-field details.
          message: isAxiosError(err) && err.response?.status === 400 ? INVALID_LINK : getErrorMessage(err, INVALID_LINK),
        }),
      );
  }, [params]);

  return (
    <AuthCard
      title={state.status === "done" ? "You're unsubscribed" : state.status === "error" ? "Something went wrong" : "One moment…"}
      subtitle={state.status === "working" ? "Updating your email preferences." : state.message}
    >
      <div className="space-y-3 text-center" data-testid="unsubscribe-result" data-status={state.status}>
        {state.status === "done" && (
          <p className="font-body text-xs text-ink/60">You'll still get emails about your own orders. Changed your mind? Turn them back on from your account.</p>
        )}
        <Link to="/shop" className="btn-shiny w-full">Back to the shop</Link>
      </div>
    </AuthCard>
  );
};

export default Unsubscribe;
