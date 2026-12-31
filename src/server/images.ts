import "server-only";
import sharp from "sharp";
import { checkImageFile, IMAGE_RULES, type ImageKind } from "@/lib/validation";
import { AppError } from "./errors";
import { storage } from "./storage";

const FORMATS = ["jpeg", "png", "webp"];
const MAX_PIXELS = 50_000_000;

/**
 * Checks an upload by decoding it, not by trusting its name or declared type,
 * then re-encodes it. That drops metadata such as GPS position and anything
 * hidden in the file.
 */
export async function processImage(
  kind: ImageKind,
  file: File,
): Promise<Buffer> {
  const rules = IMAGE_RULES[kind];
  const fail = (message: string) =>
    new AppError("invalid", "Check the highlighted fields.", {
      [kind]: message,
    });

  const problem = checkImageFile(kind, file);
  if (problem) throw fail(problem);

  const input = Buffer.from(await file.arrayBuffer());
  let width: number;
  let height: number;
  try {
    const meta = await sharp(input, {
      limitInputPixels: MAX_PIXELS,
    }).metadata();
    if (!FORMATS.includes(meta.format)) {
      throw fail("Use a JPEG, PNG or WebP image.");
    }
    ({ width, height } = meta.autoOrient);
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw fail("That file could not be read as an image.");
  }
  if (width < rules.minWidth || height < rules.minHeight) {
    throw fail(
      `Use an image of at least ${rules.minWidth} × ${rules.minHeight} pixels. This one is ${width} × ${height}.`,
    );
  }

  try {
    return await sharp(input, { limitInputPixels: MAX_PIXELS })
      .autoOrient()
      .resize(rules.width, rules.height, { fit: "cover" })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw fail("That file could not be read as an image.");
  }
}

export type ImageUploads = { banner: File | null; thumbnail: File | null };
export type SavedImages = { bannerKey?: string; thumbnailKey?: string };

/** Validates every upload before storing any, and reports all problems at once. */
export async function saveImages(
  uploads: ImageUploads,
  required: boolean,
): Promise<SavedImages> {
  const errors: Record<string, string> = {};
  const processed: Partial<Record<ImageKind, Buffer>> = {};

  for (const kind of ["banner", "thumbnail"] as const) {
    const file = uploads[kind];
    if (!file) {
      if (required) {
        errors[kind] = `Add a ${kind} image.`;
      }
      continue;
    }
    try {
      processed[kind] = await processImage(kind, file);
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      Object.assign(errors, error.fieldErrors);
    }
  }
  if (Object.keys(errors).length > 0) {
    throw new AppError("invalid", "Check the highlighted fields.", errors);
  }

  const saved: SavedImages = {};
  if (processed.banner) saved.bannerKey = await storage.save(processed.banner);
  if (processed.thumbnail) {
    saved.thumbnailKey = await storage.save(processed.thumbnail);
  }
  return saved;
}

export async function removeImages(
  keys: (string | undefined)[],
): Promise<void> {
  await Promise.all(
    keys
      .filter((key): key is string => Boolean(key))
      .map((key) =>
        storage.remove(key).catch((error) => {
          // A leftover file is harmless; failing the request over it is not.
          console.error("Could not remove image", key, error);
        }),
      ),
  );
}
