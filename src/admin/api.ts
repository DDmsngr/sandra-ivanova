import { siteSchema, type SiteContent } from "../content-schema";
const remote = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
export const localMode = import.meta.env.DEV && !remote;
export const configured = localMode || !!remote;
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
async function request<T>(
  path: string,
  token = "",
  body?: unknown,
): Promise<T> {
  if (!configured)
    throw new ApiError(
      "Редактор ещё не подключён к сайту. Настройте VITE_API_URL по инструкции ADMIN.md.",
      503,
    );
  const response = await fetch(`${remote}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      "X-Sandra-Admin": "1",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(60000),
  });
  let result;
  try {
    result = await response.json();
  } catch {
    throw new ApiError("Сервер вернул некорректный ответ", response.status);
  }
  if (!response.ok)
    throw new ApiError(
      result.error || "Не удалось выполнить запрос",
      response.status,
    );
  return result;
}
export const authenticate = (password: string) =>
  request<{ token: string }>("/api/auth", "", { password });
export async function loadContent(token: string) {
  const result = await request<{ content: SiteContent; sha: string }>(
    "/api/data/site",
    token,
  );
  return { ...result, content: siteSchema.parse(result.content) };
}
export const saveContent = (token: string, data: SiteContent, sha: string) =>
  request<{ sha: string }>("/api/save", token, { data, sha });

export async function uploadFile(file: File, token: string, pdf = false) {
  if (file.size > 20 * 1024 * 1024)
    throw new Error("Исходный файл должен быть не больше 20 МБ");
  let blob: Blob = file,
    filename = file.name;
  if (!pdf) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
      throw new Error("Выберите JPG, PNG или WebP");
    const bitmap = await createImageBitmap(file);
    try {
      const ratio = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * ratio);
      canvas.height = Math.round(bitmap.height * ratio);
      canvas
        .getContext("2d")!
        .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) =>
            b ? resolve(b) : reject(new Error("Не удалось обработать фото")),
          "image/webp",
          0.88,
        ),
      );
      filename = "photo.webp";
    } finally {
      bitmap.close();
    }
  } else if (!file.name.toLowerCase().endsWith(".pdf"))
    throw new Error("Выберите PDF-файл");
  if (blob.size > 5 * 1024 * 1024)
    throw new Error("Файл должен быть не больше 5 МБ");
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Не удалось прочитать файл"));
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.readAsDataURL(blob);
  });
  const result = await request<{ url: string }>("/api/upload", token, {
    filename,
    base64,
  });
  return { url: result.url, preview: URL.createObjectURL(blob) };
}
