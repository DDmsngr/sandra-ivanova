import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname, basename, resolve } from "node:path";
import { createServer } from "vite";
import { localAdmin } from "../server/local-admin";
import worker, { type Env } from "../worker/src/index";
import initial from "../src/data/site.json";

test("local API: auth, Unicode persistence, conflict prevention, validation and upload", async () => {
  const root = await mkdtemp(join(tmpdir(), "sandra-admin-test-"));
  await mkdir(join(root, "src/data"), { recursive: true });
  await writeFile(join(root, "src/data/site.json"), JSON.stringify(initial));
  const server = await createServer({
    configFile: false,
    root,
    plugins: [localAdmin(root)],
    server: { host: "127.0.0.1", port: 0 },
  });
  try {
    await server.listen();
    const port = (server.httpServer!.address() as { port: number }).port;
    const base = `http://127.0.0.1:${port}`;
    const call = (path: string, body?: unknown, token = "", origin = base) =>
      fetch(base + path, {
        method: body === undefined ? "GET" : "POST",
        headers: {
          Origin: origin,
          "X-Sandra-Admin": "1",
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    assert.equal((await call("/api/data/site")).status, 401);
    assert.equal(
      (await call("/api/auth", {}, "", "https://evil.example")).status,
      403,
    );
    assert.equal(
      (await fetch(base + "/api/auth", { method: "POST" })).status,
      403,
    );
    const { token } = await (await call("/api/auth", {})).json();
    const loaded = await (
      await call("/api/data/site", undefined, token)
    ).json();
    const data = structuredClone(initial);
    data.hero.tagline = "Проверка кириллицы: съёмка и театр";
    const saved = await call("/api/save", { data, sha: loaded.sha }, token);
    assert.equal(saved.status, 200);
    const savedBody = await saved.json();
    assert.equal(
      JSON.parse(await readFile(join(root, "src/data/site.json"), "utf8")).hero
        .tagline,
      data.hero.tagline,
    );
    assert.equal(
      (await call("/api/save", { data: initial, sha: loaded.sha }, token))
        .status,
      409,
    );
    assert.equal(
      (
        await call(
          "/api/save",
          { data: { ...data, films: "invalid" }, sha: savedBody.sha },
          token,
        )
      ).status,
      400,
    );
    const attack = structuredClone(data);
    attack.contacts.links[0].url = "javascript:alert(1)";
    assert.equal(
      (await call("/api/save", { data: attack, sha: savedBody.sha }, token))
        .status,
      400,
    );
    assert.equal(
      (await call("/api/data/../../secrets", undefined, token)).status >= 400,
      true,
    );
    assert.equal(
      (
        await call(
          "/api/upload",
          {
            filename: "bad.svg",
            base64: btoa('<svg onload="alert(1)"></svg>'),
          },
          token,
        )
      ).status,
      400,
    );
    const pdf = Buffer.from("%PDF-1.4\n%%EOF").toString("base64");
    const upload = await (
      await call("/api/upload", { filename: "resume.pdf", base64: pdf }, token)
    ).json();
    assert.match(upload.url, /^\/uploads\/[a-f0-9]+\.pdf$/);
    assert.equal(
      (await readFile(join(root, "public", upload.url))).toString(),
      "%PDF-1.4\n%%EOF",
    );
  } finally {
    await server.close();
    assert.equal(dirname(root), resolve(tmpdir()));
    assert.ok(basename(root).startsWith("sandra-admin-test-"));
    await rm(root, { recursive: true, force: true });
  }
});

test("production Worker: signed sessions, CORS, GitHub persistence and stale versions", async () => {
  const realFetch = globalThis.fetch;
  let sha = "a".repeat(40),
    document = structuredClone(initial),
    writes = 0,
    limited = false;
  const env: Env = {
    ADMIN_PASSWORD: "test-only-password-12345",
    GITHUB_TOKEN: "test-only-token",
    GITHUB_OWNER: "test-owner",
    GITHUB_REPO: "test-site",
    GITHUB_BRANCH: "main",
    ALLOWED_ORIGINS: "https://site.example",
    AUTH_LIMITER: { limit: async () => ({ success: !limited }) },
  };
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    assert.ok(
      url.startsWith(
        "https://api.github.com/repos/test-owner/test-site/contents/",
      ),
    );
    if (init?.method === "PUT") {
      const body = JSON.parse(String(init.body));
      if (url.includes("src/data/site.json")) {
        if (body.sha !== sha) return new Response("{}", { status: 409 });
        document = JSON.parse(
          Buffer.from(body.content, "base64").toString("utf8"),
        );
        sha = "b".repeat(40);
      } else assert.match(url, /public\/uploads\/[a-f0-9-]+\.pdf$/);
      writes++;
      return Response.json({ content: { sha } });
    }
    assert.ok(url.includes("src/data/site.json?ref=main"));
    return Response.json({
      content: Buffer.from(JSON.stringify(document)).toString("base64"),
      sha,
    });
  };
  const call = (
    path: string,
    body?: unknown,
    token = "",
    origin = "https://site.example",
  ) =>
    worker.fetch(
      new Request("https://worker.example" + path, {
        method: body === undefined ? "GET" : "POST",
        headers: {
          Origin: origin,
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
      env,
    );
  try {
    assert.equal((await call("/api/data/site")).status, 401);
    assert.equal(
      (
        await call(
          "/api/auth",
          { password: env.ADMIN_PASSWORD },
          "",
          "https://other.example",
        )
      ).status,
      403,
    );
    assert.equal((await call("/api/auth", { password: "wrong" })).status, 401);
    limited = true;
    assert.equal(
      (await call("/api/auth", { password: env.ADMIN_PASSWORD })).status,
      429,
    );
    limited = false;
    const auth = await call("/api/auth", { password: env.ADMIN_PASSWORD });
    assert.equal(auth.status, 200);
    assert.equal(
      auth.headers.get("Access-Control-Allow-Origin"),
      "https://site.example",
    );
    const { token } = (await auth.json()) as { token: string };
    assert.ok(!token.includes(env.ADMIN_PASSWORD));
    const parts = token.split(".");
    const forged =
      Buffer.from(
        JSON.stringify({ aud: "test-owner/test-site/main", exp: 9999999999 }),
      ).toString("base64url") +
      "." +
      parts[1];
    assert.equal((await call("/api/data/site", undefined, forged)).status, 401);
    assert.equal(
      (await call("/api/data/contacts", undefined, token)).status,
      404,
    );
    const loaded = (await (
      await call("/api/data/site", undefined, token)
    ).json()) as { content: typeof initial; sha: string };
    loaded.content.hero.tagline = "Новая роль — съёмки";
    assert.equal(
      (
        await call(
          "/api/save",
          { data: loaded.content, sha: loaded.sha },
          token,
        )
      ).status,
      200,
    );
    assert.equal(document.hero.tagline, "Новая роль — съёмки");
    assert.equal(
      (await call("/api/save", { data: initial, sha: loaded.sha }, token))
        .status,
      409,
    );
    assert.equal(
      (await call("/api/save", { data: {}, sha }, token)).status,
      400,
    );
    assert.equal(
      (
        await call(
          "/api/upload",
          { filename: "bad.png", base64: btoa("not an image") },
          token,
        )
      ).status,
      400,
    );
    assert.equal(
      (
        await call(
          "/api/upload",
          { filename: "resume.pdf", base64: btoa("%PDF-1.4\n%%EOF") },
          token,
        )
      ).status,
      200,
    );
    assert.equal(writes, 2);
    env.ADMIN_PASSWORD = "another-test-password-12345";
    assert.equal((await call("/api/data/site", undefined, token)).status, 401);
  } finally {
    globalThis.fetch = realFetch;
  }
});
