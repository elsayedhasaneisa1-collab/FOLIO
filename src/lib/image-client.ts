/**
 * Client-side image shrinking, so a 6 MB phone photo becomes a ~150 KB WebP
 * BEFORE it uses any mobile data, server bandwidth or storage.
 * Redrawing on a canvas also drops EXIF/GPS metadata.
 */

export type CompressOptions = {
  /** Longest side in px after shrinking. */
  maxSide: number;
  /** 0..1 */
  quality?: number;
  /** Centre-crop to a square (profile pictures). */
  square?: boolean;
};

export type CompressResult = {
  blob: Blob;
  width: number;
  height: number;
  originalBytes: number;
  bytes: number;
};

type Decoded = {
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
};

async function decode(file: File): Promise<Decoded> {
  if (typeof createImageBitmap === "function") {
    try {
      // "from-image" applies the camera's EXIF rotation.
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      /* fall through to <img> decoding */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => {} };
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}

const toBlob = (c: HTMLCanvasElement, type: string, q: number) =>
  new Promise<Blob | null>((res) => c.toBlob(res, type, q));

export async function compressImage(
  file: File,
  { maxSide, quality = 0.82, square = false }: CompressOptions
): Promise<CompressResult> {
  const img = await decode(file);
  try {
    let sx = 0;
    let sy = 0;
    let sw = img.width;
    let sh = img.height;
    if (square) {
      const s = Math.min(sw, sh);
      sx = (sw - s) / 2;
      sy = (sh - s) / 2;
      sw = sh = s;
    }
    const scale = Math.min(1, maxSide / Math.max(sw, sh));
    const tw = Math.max(1, Math.round(sw * scale));
    const th = Math.max(1, Math.round(sh * scale));

    const canvas = document.createElement("canvas");
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas-unavailable");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img.source, sx, sy, sw, sh, 0, 0, tw, th);

    let blob = await toBlob(canvas, "image/webp", quality);
    if (!blob || blob.type !== "image/webp") {
      // Older Safari cannot encode WebP: fall back to JPEG on a white base.
      ctx.globalCompositeOperation = "destination-over";
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, tw, th);
      blob = await toBlob(canvas, "image/jpeg", quality);
    }
    if (!blob) throw new Error("encode-failed");

    // Already small and untouched? Don't make it bigger.
    if (scale === 1 && !square && blob.size >= file.size) {
      return { blob: file, width: tw, height: th, originalBytes: file.size, bytes: file.size };
    }
    return { blob, width: tw, height: th, originalBytes: file.size, bytes: blob.size };
  } finally {
    img.close();
  }
}

export const formatBytes = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)} ميجابايت` : `${Math.max(1, Math.round(n / 1000))} كيلوبايت`;
