import { z } from "zod";
import { siteSchema } from "../src/content-schema";
export const MAX_BODY = 8 * 1024 * 1024;
export const saveSchema = z
  .object({ data: siteSchema, sha: z.string().min(1).max(128) })
  .strict();
export const uploadSchema = z
  .object({
    filename: z.string().min(1).max(200),
    base64: z
      .string()
      .min(1)
      .max(7 * 1024 * 1024),
  })
  .strict();
export function validateUpload(input: unknown) {
  const { filename, base64 } = uploadSchema.parse(input);
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(base64) || base64.length % 4 !== 0)
    throw new Error("Некорректный файл");
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  if (bytes.length > 5 * 1024 * 1024)
    throw new Error("Файл должен быть не больше 5 МБ");
  const prefix = String.fromCharCode(...bytes.slice(0, 12));
  let extension = "";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    extension = "jpg";
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v))
    extension = "png";
  if (prefix.startsWith("RIFF") && prefix.slice(8) === "WEBP")
    extension = "webp";
  if (prefix.startsWith("%PDF-")) extension = "pdf";
  const requested = filename
    .split(".")
    .at(-1)
    ?.toLowerCase()
    .replace("jpeg", "jpg");
  if (!extension || requested !== extension)
    throw new Error(
      "Допустимы JPG, PNG, WebP или PDF с соответствующим расширением",
    );
  return { bytes, base64, extension };
}
