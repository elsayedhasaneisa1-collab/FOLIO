import "server-only";
import { and, eq, gt, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { blockedSenders } from "@/db/schema";
import { ipHash } from "@/lib/auth";

/** True when this IP (hashed) is currently blocked from sending messages. */
export async function isSenderBlocked(ip: string): Promise<boolean> {
  try {
    const rows = await db
      .select({ ipHash: blockedSenders.ipHash })
      .from(blockedSenders)
      .where(
        and(
          eq(blockedSenders.ipHash, ipHash(ip)),
          or(isNull(blockedSenders.expiresAt), gt(blockedSenders.expiresAt, new Date()))
        )
      )
      .limit(1);
    return rows.length > 0;
  } catch {
    // Table missing (migration not run yet) must never break messaging.
    return false;
  }
}
