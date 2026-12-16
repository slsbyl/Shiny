import { beforeEach, describe, expect, it } from "vitest";
import { isObject, readJson, writeJson } from "@/lib/storage";
import { CANCEL_WINDOW_MS, readLastOrder, saveLastOrder } from "@/lib/lastOrder";
import { getErrorMessage } from "@/lib/api";
import { AxiosError, AxiosHeaders } from "axios";

const isNamed = (v: unknown): v is { name: string } => isObject(v) && typeof v.name === "string";

describe("storage", () => {
  beforeEach(() => localStorage.clear());

  it("round-trips valid data", () => {
    writeJson("k", { name: "shiny" });
    expect(readJson("k", isNamed)).toEqual({ name: "shiny" });
  });

  it("rejects corrupt or unexpected data instead of throwing", () => {
    localStorage.setItem("k", "{not json");
    expect(readJson("k", isNamed)).toBeNull();
    localStorage.setItem("k", JSON.stringify({ name: 42 }));
    expect(readJson("k", isNamed)).toBeNull();
  });

  it("forgets the last order once the cancel window has passed", () => {
    saveLastOrder({ id: "1", cancelToken: "t", total: 10, placedAt: Date.now() });
    expect(readLastOrder()?.id).toBe("1");
    saveLastOrder({ id: "2", cancelToken: "t", total: 10, placedAt: Date.now() - CANCEL_WINDOW_MS - 1 });
    expect(readLastOrder()).toBeNull();
  });
});

describe("getErrorMessage", () => {
  const httpError = (status: number, data: unknown) =>
    new AxiosError("fail", "ERR", undefined, undefined, { status, data, statusText: "", headers: {}, config: { headers: new AxiosHeaders() } });

  it("prefers the server's message", () => {
    expect(getErrorMessage(httpError(400, { message: "Email is invalid." }))).toBe("Email is invalid.");
  });

  it("explains rate limits and network failures", () => {
    expect(getErrorMessage(httpError(429, {}))).toMatch(/too many/i);
    expect(getErrorMessage(new AxiosError("Network Error"))).toMatch(/couldn't reach/i);
  });
});
