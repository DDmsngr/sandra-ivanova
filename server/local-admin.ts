import type { Plugin } from "vite";
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { readFile, mkdir, writeFile, rename } from "node:fs/promises";
import { resolve, join } from "node:path";
import { ZodError } from "zod";
import { MAX_BODY, saveSchema, validateUpload } from "./validation";

export function localAdmin(root: string): Plugin {
  const token = randomBytes(32).toString("hex");
  const contentFile = resolve(root, "src/data/site.json");
  let writing = false;
  return {
    name: "sandra-local-admin",
    apply: "serve",
    handleHotUpdate(ctx) {
      // Keep unsaved editor state alive when another tab saves content.
      if (ctx.file.replaceAll("\\", "/") === contentFile.replaceAll("\\", "/"))
        return [];
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = (req.url || "").split("?")[0];
        if (!path.startsWith("/api/")) return next();
        const reply = (status: number, data: unknown) => {
          res.writeHead(status, {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
          });
          res.end(JSON.stringify(data));
        };
        const remote = req.socket.remoteAddress,
          host = req.headers.host || "";
        if (
          !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(remote || "") ||
          !/^127\.0\.0\.1:\d+$/.test(host)
        )
          return reply(403, {
            error: "Локальный редактор доступен только на 127.0.0.1",
          });
        if (
          req.headers["x-sandra-admin"] !== "1" ||
          (req.headers["sec-fetch-site"] &&
            req.headers["sec-fetch-site"] !== "same-origin") ||
          (req.method === "POST" && req.headers.origin !== `http://${host}`)
        )
          return reply(403, { error: "Недопустимый источник запроса" });
        if (path === "/api/auth" && req.method === "POST")
          return reply(200, { token });
        const supplied = Buffer.from(
          (req.headers.authorization || "").replace(/^Bearer /, ""),
        );
        const expected = Buffer.from(token);
        if (
          supplied.length !== expected.length ||
          !timingSafeEqual(supplied, expected)
        )
          return reply(401, { error: "Сессия истекла. Войдите снова." });
        try {
          const digest = (raw: Buffer) =>
            createHash("sha256").update(raw).digest("hex");
          if (path === "/api/data/site" && req.method === "GET") {
            const raw = await readFile(contentFile);
            return reply(200, {
              content: JSON.parse(raw.toString("utf8")),
              sha: digest(raw),
            });
          }
          if (
            req.method !== "POST" ||
            !["/api/save", "/api/upload"].includes(path)
          )
            return reply(404, { error: "Не найдено" });
          if (!req.headers["content-type"]?.startsWith("application/json"))
            return reply(415, { error: "Ожидается JSON" });
          const chunks: Buffer[] = [];
          let size = 0;
          for await (const chunk of req) {
            size += chunk.length;
            if (size > MAX_BODY)
              return reply(413, { error: "Слишком большой запрос" });
            chunks.push(Buffer.from(chunk));
          }
          const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          if (path === "/api/upload") {
            const upload = validateUpload(body);
            const filename = `${randomBytes(16).toString("hex")}.${upload.extension}`;
            const folder = resolve(root, "public/uploads");
            await mkdir(folder, { recursive: true });
            await writeFile(join(folder, filename), upload.bytes, {
              flag: "wx",
            });
            return reply(200, { url: `/uploads/${filename}` });
          }
          const { data, sha } = saveSchema.parse(body);
          if (writing)
            return reply(409, {
              error: "Идёт другое сохранение. Повторите попытку.",
            });
          writing = true;
          try {
            const raw = await readFile(contentFile);
            if (digest(raw) !== sha)
              return reply(409, {
                error:
                  "Сайт изменён в другой вкладке. Скачайте свой черновик, затем загрузите актуальную версию.",
              });
            const output = Buffer.from(
              JSON.stringify(data, null, 2) + "\n",
              "utf8",
            );
            await writeFile(contentFile + ".tmp", output);
            await rename(contentFile + ".tmp", contentFile);
            return reply(200, { sha: digest(output) });
          } finally {
            writing = false;
          }
        } catch (error) {
          if (error instanceof ZodError)
            return reply(400, {
              error: error.issues
                .map((i) => `${i.path.join(".")}: ${i.message}`)
                .join("; "),
            });
          if (error instanceof SyntaxError)
            return reply(400, { error: "Некорректный JSON" });
          return reply(400, {
            error:
              error instanceof Error ? error.message : "Не удалось сохранить",
          });
        }
      });
    },
  };
}
