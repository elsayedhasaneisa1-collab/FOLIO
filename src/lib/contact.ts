/**
 * Phone / WhatsApp helpers. Pure functions — safe on server and client.
 */

/** Digits only, converting Egyptian local formats to international (20…). */
export function toWaNumber(raw: string | null | undefined): string {
  let d = String(raw ?? "").replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("00")) d = d.slice(2);
  // 01xxxxxxxxx  → 201xxxxxxxxx
  if (d.startsWith("0") && d.length === 11) d = "20" + d.slice(1);
  // 1xxxxxxxxx (10 digits, no leading zero) → 201xxxxxxxxx
  if (/^1[0125]\d{8}$/.test(d)) d = "20" + d;
  return d;
}

/** A real, usable number (rejects empty values and the all-zero placeholder). */
export function isUsablePhone(raw: string | null | undefined): boolean {
  const d = toWaNumber(raw);
  if (d.length < 10 || d.length > 15) return false;
  return !/^(\d)\1+$/.test(d) && !/0{6,}/.test(d);
}

export function waLink(number: string, text?: string): string {
  const n = toWaNumber(number);
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

/** Egyptian mobile: 01[0125]xxxxxxxx */
export function isEgyptianMobile(raw: string): boolean {
  const d = String(raw).replace(/\D/g, "");
  return /^(?:20)?0?1[0125]\d{8}$/.test(d);
}
