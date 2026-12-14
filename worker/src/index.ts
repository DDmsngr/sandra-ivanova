import { z } from "zod";
import { siteSchema, validationMessage } from "../../src/content-schema";
import { MAX_BODY, saveSchema, validateUpload } from "../../server/validation";

export interface Env {
  ADMIN_PASSWORD: string;
  GITHUB_TOKEN: string;
  GITHUB_OWNER: string;
  GITHUB_REPO: string;
  GITHUB_BRANCH: string;
  ALLOWED_ORIGINS: string;
  AUTH_LIMITER: {
    limit: (options: { key: string }) => Promise<{ success: boolean }>;
  };
}
class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const DATA_PATH = "src/data/site.json";
const encoder = new TextEncoder();
function base64(bytes: Uint8Array) {
  let out = "";
  for (const byte of bytes) out += String.fromCharCode(byte);
  return btoa(out);
}
function unbase64(s: string) {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
const url64 = (bytes: Uint8Array) =>
  base64(bytes).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const fromUrl64 = (s: string) =>
  unbase64(s.replaceAll("-", "+").replaceAll("_", "/"));
const audience = (env: Env) =>
  `${env.GITHUB_OWNER}/${env.GITHUB_REPO}/${env.GITHUB_BRANCH}`;
async function key(env: Env) {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(env.ADMIN_PASSWORD),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}
async function passwordMatches(provided: string, expected: string) {
  const a = new Uint8Array(
    await crypto.subtle.digest("SHA-256", encoder.encode(provided)),
  );
  const b = new Uint8Array(
    await crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  );
  let diff = 0;
  for (let i = 0; i < 32; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
async function session(env: Env) {
  const payload = url64(
    encoder.encode(
      JSON.stringify({
        aud: audience(env),
        exp: Math.floor(Date.now() / 1000) + 8 * 60 * 60,
        nonce: crypto.randomUUID(),
      }),
    ),
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    await key(env),
    encoder.encode(payload),
  );
  return `${payload}.${url64(new Uint8Array(signature))}`;
}
async function authorized(request: Request, env: Env) {
  try {
    const token =
      request.headers.get("Authorization")?.replace(/^Bearer /, "") || "";
    if (token.length > 2000) return false;
    const parts = token.split(".");
    if (parts.length !== 2) return false;
    const [payload, signature] = parts;
    if (
      !(await crypto.subtle.verify(
        "HMAC",
        await key(env),
        fromUrl64(signature),
        encoder.encode(payload),
      ))
    )
      return false;
    const data = JSON.parse(new TextDecoder().decode(fromUrl64(payload)));
    return (
      data.aud === audience(env) &&
      Number.isFinite(data.exp) &&
      data.exp > Math.floor(Date.now() / 1000)
    );
  } catch {
    return false;
  }
}
async function body(request: Request) {
  if (!request.headers.get("Content-Type")?.startsWith("application/json"))
    throw new HttpError(415, "Ожидается JSON");
  if (Number(request.headers.get("Content-Length")) > MAX_BODY)
    throw new HttpError(413, "Слишком большой запрос");
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400, "Пустой запрос");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BODY) {
      await reader.cancel();
      throw new HttpError(413, "Слишком большой запрос");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new HttpError(400, "Некорректный JSON");
  }
}
async function github(env: Env, path: string, options?: unknown) {
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  const url = `https://api.github.com/repos/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}/contents/${encodedPath}`;
  const response = await fetch(
    url + (options ? "" : `?ref=${encodeURIComponent(env.GITHUB_BRANCH)}`),
    {
      method: options ? "PUT" : "GET",
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        "User-Agent": "sandra-site-admin",
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      ...(options ? { body: JSON.stringify(options) } : {}),
      signal: AbortSignal.timeout(25000),
    },
  );
  if (response.status === 409)
    throw new HttpError(
      409,
      "Сайт изменён в другой вкладке. Скачайте черновик, затем загрузите актуальную версию.",
    );
  if (!response.ok)
    throw new HttpError(
      502,
      `Не удалось сохранить или прочитать данные в GitHub (${response.status}). Проверьте подключение и повторите попытку.`,
    );
  return response.json() as Promise<
    { content: string; sha: string } | { content: { sha: string } }
  >;
}
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get("Origin") || "";
    const allowed =
      env.ALLOWED_ORIGINS?.split(",")
        .map((s) => s.trim())
        .includes(origin) && origin !== "";
    const headers: Record<string, string> = {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      Vary: "Origin",
    };
    if (allowed) {
      headers["Access-Control-Allow-Origin"] = origin;
      headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
      headers["Access-Control-Allow-Headers"] =
        "Authorization, Content-Type, X-Sandra-Admin";
    }
    const reply = (status: number, result: unknown) =>
      new Response(JSON.stringify(result), { status, headers });
    if (!allowed)
      return reply(403, { error: "Доступ с этого сайта не разрешён" });
    if (request.method === "OPTIONS")
      return new Response(null, { status: 204, headers });
    if (
      !env.ADMIN_PASSWORD ||
      env.ADMIN_PASSWORD.length < 16 ||
      !env.GITHUB_TOKEN ||
      !env.GITHUB_OWNER ||
      !env.GITHUB_REPO ||
      !env.GITHUB_BRANCH ||
      !env.AUTH_LIMITER
    )
      return reply(503, { error: "Подключение редактора ещё не настроено" });
    try {
      const path = new URL(request.url).pathname;
      if (path === "/api/auth" && request.method === "POST") {
        if (
          !(await env.AUTH_LIMITER.limit({ key: "sandra-admin-login" })).success
        )
          return reply(429, {
            error: "Слишком много попыток входа. Попробуйте через минуту.",
          });
        const input = z
          .object({ password: z.string().min(1).max(1024) })
          .parse(await body(request));
        if (!(await passwordMatches(input.password, env.ADMIN_PASSWORD)))
          return reply(401, { error: "Неверный пароль" });
        return reply(200, { token: await session(env) });
      }
      if (!(await authorized(request, env)))
        return reply(401, {
          error:
            "Сессия истекла. Выйдите и войдите снова. Черновик сохранится.",
        });
      if (path === "/api/data/site" && request.method === "GET") {
        const file = (await github(env, DATA_PATH)) as {
          content: string;
          sha: string;
        };
        const content = siteSchema.parse(
          JSON.parse(
            new TextDecoder().decode(unbase64(file.content.replace(/\s/g, ""))),
          ),
        );
        return reply(200, { content, sha: file.sha });
      }
      if (path === "/api/save" && request.method === "POST") {
        const input = saveSchema.parse(await body(request));
        if (!/^[a-f0-9]{40}$/.test(input.sha))
          throw new HttpError(
            400,
            "Неизвестная версия данных. Перезагрузите сохранённую версию.",
          );
        const result = (await github(env, DATA_PATH, {
          message: "content: update Sandra portfolio",
          branch: env.GITHUB_BRANCH,
          sha: input.sha,
          content: base64(
            encoder.encode(JSON.stringify(input.data, null, 2) + "\n"),
          ),
        })) as { content: { sha: string } };
        return reply(200, { sha: result.content.sha });
      }
      if (path === "/api/upload" && request.method === "POST") {
        let upload;
        try {
          upload = validateUpload(await body(request));
        } catch (error) {
          if (error instanceof HttpError) throw error;
          throw new HttpError(
            400,
            error instanceof Error ? error.message : "Некорректный файл",
          );
        }
        const filename = `${crypto.randomUUID()}.${upload.extension}`;
        await github(env, `public/uploads/${filename}`, {
          message: "content: upload portfolio media",
          branch: env.GITHUB_BRANCH,
          content: upload.base64,
        });
        return reply(200, { url: `/uploads/${filename}` });
      }
      return reply(404, { error: "Раздел не найден" });
    } catch (error) {
      if (error instanceof HttpError)
        return reply(error.status, { error: error.message });
      if (error instanceof z.ZodError)
        return reply(400, { error: validationMessage(error) });
      return reply(502, {
        error:
          "Сервис временно недоступен. Черновик не удалён — повторите попытку.",
      });
    }
  },
};
