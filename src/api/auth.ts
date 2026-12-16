import { api, unwrap } from "@/lib/api";
import type { User } from "@/types";

interface SessionResponse {
  status: string;
  token: string;
  data: { user: User };
}

export interface Session {
  token: string;
  user: User;
}

const toSession = (body: SessionResponse): Session => ({ token: body.token, user: body.data.user });

export const authApi = {
  login: async (email: string, password: string) =>
    toSession((await api.post<SessionResponse>("/users/login", { email, password })).data),

  /** Creates an unconfirmed account and emails a 6-digit code; `verifyEmail` then signs the person in. */
  signup: async (input: { name: string; email: string; password: string; phone?: string; marketingEmails?: boolean }) =>
    (await api.post<{ message: string; data: { email: string } }>("/users/signup", input)).data,

  verifyEmail: async (email: string, code: string) =>
    toSession((await api.post<SessionResponse>("/users/verify-email", { email, code })).data),

  resendCode: async (email: string) => (await api.post<{ message: string }>("/users/resend-code", { email })).data.message,

  setMarketingEmails: async (marketingEmails: boolean) =>
    unwrap<{ user: User }>(await api.patch("/users/me/preferences", { marketingEmails })).user,

  unsubscribe: async (u: string, t: string) => (await api.post<{ message: string }>("/users/unsubscribe", { u, t })).data.message,

  me: async () => unwrap<{ user: User }>(await api.get("/users/me")).user,

  forgotPassword: async (email: string) =>
    (await api.post<{ message: string }>("/users/forgot-password", { email })).data.message,

  resetPassword: async (token: string, password: string, passwordConfirm: string) =>
    toSession(
      (await api.patch<SessionResponse>(`/users/reset-password/${encodeURIComponent(token)}`, { password, passwordConfirm })).data,
    ),
};
