import "server-only";
import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, type User } from "@/db/schema";

/* ================================================================
   Sessions are signed, httpOnly cookies carrying
   `userId.expiresAt.sessionVersion.signature`.
   Passwords are scrypt hashes — never stored or logged in plaintext.
   ================================================================ */

export const SESSION_COOKIE = "folio_session";
const SESSION_DAYS = 30;

const SECRET =
  process.env.SESSION_SECRET ??
  crypto
    .createHash("sha256")
    .update("folio::session::" + (process.env.DATABASE_URL ?? "local"))
    .digest("hex");

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hash] = parts;
  const expected = Buffer.from(hash, "hex");
  const actual = crypto.scryptSync(password, salt, 64);
  return (
    actual.length === expected.length && crypto.timingSafeEqual(actual, expected)
  );
}

function signature(body: string): string {
  return crypto.createHmac("sha256", SECRET).update(body).digest("base64url");
}

export function createSessionToken(user: Pick<User, "id" | "sessionVersion">) {
  const exp = Date.now() + SESSION_DAYS * 86400_000;
  const body = `${user.id}.${exp}.${user.sessionVersion}`;
  return `${body}.${signature(body)}`;
}

export async function setSessionCookie(user: Pick<User, "id" | "sessionVersion">) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, createSessionToken(user), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

/** Returns the signed-in user or null. Never throws. */
export async function getSessionUser(): Promise<User | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [id, expStr, verStr, sig] = parts;
  const body = `${id}.${expStr}.${verStr}`;
  if (signature(body) !== sig) return null;

  const exp = Number(expStr);
  const ver = Number(verStr);
  if (!Number.isFinite(exp) || exp < Date.now()) return null;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;

  const rows = await db
    .select()
    .from(users)
    .where(eq(users.id, id))
    .limit(1);
  const user = rows[0];
  if (!user || user.sessionVersion !== ver) return null;
  return user;
}

export async function requireUser(): Promise<User> {
  const user = await getSessionUser();
  if (!user) throw new Error("UNAUTHENTICATED");
  return user;
}

/** Admin is decided by the database role — never by the client. */
export async function requireAdmin(): Promise<User> {
  const user = await getSessionUser();
  if (!user) throw new Error("UNAUTHENTICATED");
  if (user.role !== "admin") throw new Error("FORBIDDEN");
  return user;
}

/**
 * Staff = admin or moderator. Moderators may only use the moderation tools
 * (reports, pages, messages, unlocking users); everything else is admin-only.
 */
export async function requireStaff(): Promise<User> {
  const user = await getSessionUser();
  if (!user) throw new Error("UNAUTHENTICATED");
  if (user.role !== "admin" && user.role !== "moderator") {
    throw new Error("FORBIDDEN");
  }
  return user;
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  const fwd = h.get("x-forwarded-for");
  return (fwd?.split(",")[0] ?? h.get("x-real-ip") ?? "0.0.0.0").trim();
}

/** Stable per-day salted hash: enough to count roughly-unique visits. */
export function visitorHash(ip: string, ua: string, salt: string): string {
  return crypto
    .createHash("sha256")
    .update(`${salt}|${ip}|${ua}`)
    .digest("hex")
    .slice(0, 32);
}

export function ipHash(ip: string): string {
  return crypto
    .createHash("sha256")
    .update(`${SECRET}|${ip}`)
    .digest("hex")
    .slice(0, 32);
}

export function randomToken(len = 24): string {
  return crypto.randomBytes(len).toString("base64url").slice(0, len);
}
