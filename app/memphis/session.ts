import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { metric } from "@vercel/functions";

const cookieName = "memphis_session";
const lifetime = 8 * 60 * 60;
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/memphis",
} as const;

function signature(value: string) {
  return createHmac("sha256", process.env.MEMPHIS_SESSION_KEY!).update(value).digest();
}

function sessionToken(expires: number) {
  const mac = signature(`memphis:${expires}:${process.env.MEMPHIS_PASSWORD}`);
  return `${expires}.${mac.toString("base64url")}`;
}

export async function hasAccess() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !process.env.MEMPHIS_PASSWORD || !process.env.MEMPHIS_SESSION_KEY) return false;
  const expires = Number(token.split(".")[0]);
  if (!Number.isSafeInteger(expires) || expires <= Date.now()) return false;
  const expected = Buffer.from(sessionToken(expires));
  const actual = Buffer.from(token);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function unlock(data: FormData) {
  "use server";
  const start = performance.now();
  const submitted = data.get("password");
  const password = process.env.MEMPHIS_PASSWORD;
  const accepted = !!password && !!process.env.MEMPHIS_SESSION_KEY && typeof submitted === "string"
    && timingSafeEqual(signature(submitted), signature(password));
  metric("memphis.login", 1, { outcome: accepted ? "accepted" : "denied" });
  metric("memphis.login_ms", performance.now() - start);
  if (!accepted) redirect("/memphis?error=1");
  (await cookies()).set(cookieName, sessionToken(Date.now() + lifetime * 1000), {
    ...cookieOptions, maxAge: lifetime,
  });
  redirect("/memphis");
}

export async function lock() {
  "use server";
  (await cookies()).set(cookieName, "", { ...cookieOptions, maxAge: 0 });
  redirect("/memphis");
}
