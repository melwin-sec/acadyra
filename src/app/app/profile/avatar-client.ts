import { AVATAR_ENDPOINT, AVATAR_SHORTCUT_ENDPOINT, AVATAR_OWNER_HEADER, PHOTO_BYTES, PHOTO_SIDE, PHOTO_SOURCE_BYTES, PHOTO_SOURCE_PIXELS, PHOTO_TYPES } from "./avatar-contract";

export type PhotoView =
  | { kind: "loading" | "missing" | "invalid" | "unavailable" | "session" }
  | { kind: "ready"; src: string };

export function photoInputIssue(file: Pick<File, "type" | "size">): string | null {
  if (!PHOTO_TYPES.some(type => type === file.type)) return "Choose a JPEG, PNG or WebP image.";
  if (!file.size) return "Choose a non-empty image.";
  if (file.size > PHOTO_SOURCE_BYTES) return "Choose an image smaller than 12 MiB.";
  return null;
}

export function squareCrop(width: number, height: number) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 || width * height > PHOTO_SOURCE_PIXELS) {
    throw new Error("Choose an image no larger than 24 megapixels.");
  }
  const side = Math.min(width, height);
  return { x: (width - side) / 2, y: (height - side) / 2, side };
}

export function photoDataUrl(blob: Blob): Promise<string> {
  if (blob.type !== "image/jpeg" || !blob.size || blob.size > PHOTO_BYTES) return Promise.reject(new Error("Invalid photo."));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === "string" && result.startsWith("data:image/jpeg;base64,")) resolve(result);
      else reject(new Error("Invalid photo."));
    };
    reader.onerror = () => reject(new Error("Unable to read photo."));
    reader.onabort = () => reject(new Error("Unable to read photo."));
    reader.readAsDataURL(blob);
  });
}

// Local preparation is a bandwidth/privacy optimization, not authorization or
// a substitute for the server's independent decoder and size checks.
export async function preparePhoto(file: File): Promise<Blob> {
  const issue = photoInputIssue(file);
  if (issue) throw new Error(issue);
  const source = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = source;
    try { await image.decode(); } catch { throw new Error("Unable to open this image."); }
    const crop = squareCrop(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = PHOTO_SIDE;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Photo processing is unavailable in this browser.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, PHOTO_SIDE, PHOTO_SIDE);
    context.drawImage(image, crop.x, crop.y, crop.side, crop.side, 0, 0, PHOTO_SIDE, PHOTO_SIDE);
    for (const quality of [.85, .7, .55, .4]) {
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob?.type === "image/jpeg" && blob.size > 0 && blob.size <= PHOTO_BYTES) return blob;
    }
    throw new Error("Unable to compress this image. Choose another photo.");
  } finally {
    URL.revokeObjectURL(source);
  }
}

export function requestPhoto(ownerId: string, method: "GET" | "POST" | "DELETE", signal: AbortSignal, body?: Blob, variant: "full" | "shortcut" = "full") {
  const headers = new Headers({ [AVATAR_OWNER_HEADER]: ownerId });
  if (body) headers.set("Content-Type", "image/jpeg");
  const endpoint = method === "GET" && variant === "shortcut" ? AVATAR_SHORTCUT_ENDPOINT : AVATAR_ENDPOINT;
  return fetch(endpoint, { method, headers, body, signal, cache: "no-store", credentials: "same-origin", redirect: "error" });
}

export async function loadPhoto(ownerId: string, signal: AbortSignal, variant: "full" | "shortcut" = "full"): Promise<PhotoView> {
  try {
    const response = await requestPhoto(ownerId, "GET", signal, undefined, variant);
    if (response.status === 401 || response.status === 409) return { kind: "session" };
    if (response.status === 422) return { kind: "invalid" };
    if (response.status === 404) {
      const body = await response.json();
      return { kind: body.error === "no_avatar" ? "missing" : "unavailable" };
    }
    if (response.status !== 200) return { kind: "unavailable" };
    const blob = await response.blob();
    return { kind: "ready", src: await photoDataUrl(blob) };
  } catch {
    return { kind: "unavailable" };
  }
}
