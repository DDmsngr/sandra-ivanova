import { defineConfig, loadEnv } from "vite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { localAdmin } from "./server/local-admin";
import { siteSchema } from "./src/content-schema";
const root = fileURLToPath(new URL(".", import.meta.url));
const escape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, root, "");
  return {
    base: env.VITE_BASE_PATH || "/",
    server: { host: "127.0.0.1", port: 5187, strictPort: true },
    plugins: [
      localAdmin(root),
      {
        name: "content-metadata",
        transformIndexHtml(html) {
          const data = siteSchema.parse(
            JSON.parse(
              readFileSync(
                new URL("./src/data/site.json", import.meta.url),
                "utf8",
              ),
            ),
          );
          return html
            .replace(
              /<title>.*?<\/title>/,
              () => `<title>${escape(data.seo.title)}</title>`,
            )
            .replace(
              /(<meta name="description" content=")[^"]*/,
              (_, prefix) => prefix + escape(data.seo.description),
            )
            .replace(
              /(<meta property="og:title" content=")[^"]*/,
              (_, prefix) => prefix + escape(data.seo.title),
            )
            .replace(
              /(<meta property="og:description" content=")[^"]*/,
              (_, prefix) => prefix + escape(data.seo.description),
            )
            .replace(
              /<script type="application\/ld\+json">.*?<\/script>/,
              () =>
                `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "Person", name: `${data.hero.firstName} ${data.hero.lastName}`, alternateName: data.hero.latinName, jobTitle: data.hero.profession, sameAs: data.contacts.links.map((l) => l.url) }).replace(/</g, "\\u003c")}</script>`,
            );
        },
      },
    ],
  };
});
