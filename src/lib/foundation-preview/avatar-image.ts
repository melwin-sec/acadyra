import sharp from "sharp";

export const AVATAR_BUCKET = "student-avatars";
export const AVATAR_SIDE = 512;
export const AVATAR_SHORTCUT_SIDE = 112;
export const AVATAR_MAX_BYTES = 256 * 1024;
export const AVATAR_INPUT_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_BODY_TIMEOUT_MS = 10_000;
const MAX_PIXELS = 12_000_000;
const FORMATS = new Map([["image/jpeg", "jpeg"], ["image/png", "png"], ["image/webp", "webp"]]);

export function avatarContentType(value: string | null): string | null {
  const mime = value?.trim().toLowerCase() ?? "";
  return FORMATS.has(mime) ? mime : null;
}

export class AvatarInputError extends Error {
  constructor(readonly status: 400 | 408 | 413 | 415) {
    super("Invalid avatar input");
  }
}

// Enforce byte limits before allocating a complete request body. Content-Length
// is only an early rejection; the streamed count is authoritative.
export async function readAvatarBody(request: Request): Promise<Buffer> {
  const length = request.headers.get("content-length");
  if (length !== null) {
    if (!/^\d+$/.test(length)) throw new AvatarInputError(400);
    if (Number(length) > AVATAR_INPUT_MAX_BYTES) throw new AvatarInputError(413);
  }
  if (!request.body) throw new AvatarInputError(400);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Absolute deadline for the complete body, not a new allowance per chunk.
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new AvatarInputError(408));
      void reader.cancel().catch(() => undefined);
    }, AVATAR_BODY_TIMEOUT_MS);
  });
  try {
    for (;;) {
      const { done, value } = await Promise.race([reader.read(), deadline]);
      if (done) break;
      size += value.byteLength;
      if (size > AVATAR_INPUT_MAX_BYTES) {
        void reader.cancel().catch(() => undefined);
        throw new AvatarInputError(413);
      }
      chunks.push(value);
    }
  } finally {
    clearTimeout(timer);
    reader.releaseLock();
  }
  if (!size) throw new AvatarInputError(400);
  return Buffer.concat(chunks, size);
}

function expectedSignature(bytes: Buffer, format: string): boolean {
  if (format === "jpeg") return bytes.length >= 4 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (format === "png") return bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  return bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
}

// Full pixel decoding and re-encoding, never forward uploaded bytes. Sharp
// strips EXIF/XMP/ICC metadata by default. Reject animated/multi-page files.
export async function normalizeAvatar(bytes: Buffer, contentType: string, variant: "full" | "shortcut" = "full"): Promise<Buffer> {
  if (!bytes.length) throw new AvatarInputError(400);
  if (bytes.length > AVATAR_INPUT_MAX_BYTES) throw new AvatarInputError(413);
  const format = FORMATS.get(contentType);
  if (!format || !expectedSignature(bytes, format)) throw new AvatarInputError(415);
  try {
    const source = sharp(bytes, { failOn: "warning", limitInputPixels: MAX_PIXELS });
    const metadata = await source.metadata();
    if (metadata.format !== format || !metadata.width || !metadata.height ||
        metadata.width * metadata.height > MAX_PIXELS || (metadata.pages ?? 1) !== 1) throw new AvatarInputError(415);
    // Four device pixels per CSS pixel are sufficient for the 28px shortcut.
    // The caller can select only a fixed rendition, never arbitrary dimensions.
    const side = variant === "shortcut" ? AVATAR_SHORTCUT_SIDE : AVATAR_SIDE;
    const resized = source.rotate().resize(side, side, { fit: "cover" })
      .flatten({ background: "#ffffff" }).toColourspace("srgb");
    for (const quality of [82, 68, 50, 35]) {
      const output = await resized.clone().jpeg({ quality, chromaSubsampling: "4:2:0" }).timeout({ seconds: 5 }).toBuffer();
      if (output.length <= AVATAR_MAX_BYTES) return output;
    }
    throw new AvatarInputError(413);
  } catch (error) {
    if (error instanceof AvatarInputError) throw error;
    throw new AvatarInputError(415);
  }
}
