import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "admin_session";
const MAX_AGE = 60 * 60 * 8;

function secret() {
  return process.env.ADMIN_SESSION_SECRET ?? "";
}

function sign(value: string) {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

export async function createAdminSession(username: string) {
  const issuedAt = Date.now();
  const value = `${username}:${issuedAt}`;
  (await cookies()).set(COOKIE_NAME, `${value}.${sign(value)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: MAX_AGE,
    path: "/",
  });
}

export async function clearAdminSession() {
  (await cookies()).delete(COOKIE_NAME);
}

export async function isAdminSessionValid() {
  if (!secret()) return false;
  const cookie = (await cookies()).get(COOKIE_NAME)?.value;
  if (!cookie) return false;
  const separator = cookie.lastIndexOf(".");
  if (separator < 1) return false;
  const value = cookie.slice(0, separator);
  const signature = cookie.slice(separator + 1);
  const expected = sign(value);
  const expectedBuffer = Buffer.from(expected);
  const signatureBuffer = Buffer.from(signature);
  if (expectedBuffer.length !== signatureBuffer.length) return false;
  if (!timingSafeEqual(expectedBuffer, signatureBuffer)) return false;
  const [username, issuedAt] = value.split(":");
  return (
    (username === "angga" || username === "isra") &&
    Date.now() - Number(issuedAt) < MAX_AGE * 1000
  );
}

export async function getAdminUsername() {
  if (!(await isAdminSessionValid())) return null;
  const cookie = (await cookies()).get(COOKIE_NAME)?.value;
  if (!cookie) return null;
  const username = cookie.slice(0, cookie.lastIndexOf(".")).split(":")[0];
  return (username === "isra" ? "202" : "201") as "201" | "202";
}
