import { z } from "zod";

const text = z.string().max(8000);
const short = z.string().trim().min(1, "Заполните поле").max(300);
const localAsset = /^\/(?:photos|uploads)\/[a-zA-Z0-9._-]+$/;
export const assetUrl = z
  .string()
  .refine(
    (v) => localAsset.test(v) || v === "/sandra-ivanova-cv.pdf",
    "Выберите загруженный файл",
  );
const externalUrl = z
  .string()
  .max(2000)
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === "https:" && !u.username && !u.password;
    } catch {
      return false;
    }
  }, "Укажите ссылку https://");
export const imageSchema = z.object({
  src: assetUrl,
  small: z.union([assetUrl, z.literal("")]),
  large: z.union([assetUrl, z.literal("")]),
  alt: short,
  position: z.enum([
    "center top",
    "center center",
    "center bottom",
    "center 25%",
  ]),
});
export const filmSchema = z.object({
  title: short,
  role: text,
  year: z.string().regex(/^(19|20)\d{2}$/, "Год: четыре цифры"),
  category: z.enum(["Кино", "Сериалы", "Другие работы"]),
  detail: text,
});
export const sectionSchemas = {
  hero: z.object({
    firstName: short,
    lastName: short,
    latinName: short,
    profession: short,
    city: short,
    country: short,
    tagline: text,
    photo: imageSchema,
    credits: z.array(short).max(5),
  }),
  about: z.object({
    intro: text,
    paragraphs: z.array(text.min(1)).max(20),
    education: z.array(z.object({ title: short, detail: text })).max(30),
  }),
  films: z.array(filmSchema).max(500),
  theatre: z.array(z.object({ title: short, role: text })).max(200),
  video: z.object({
    title: short,
    subtitle: short,
    caption: text,
    youtubeId: z
      .string()
      .regex(/^[A-Za-z0-9_-]{11}$/, "Нужен ID YouTube из 11 символов"),
    photo: imageSchema,
    links: z.array(z.object({ label: short, url: externalUrl })).max(20),
  }),
  gallery: z.object({
    title: short,
    photos: z
      .array(imageSchema.extend({ label: short }))
      .min(1, "Оставьте хотя бы одну фотографию")
      .max(200),
  }),
  profile: z.object({
    title: short,
    description: text,
    resume: assetUrl.refine((v) => v.endsWith(".pdf"), "Нужен PDF"),
    facts: z.array(z.object({ label: short, value: short })).max(40),
    skills: text,
  }),
  contacts: z.object({
    title: short,
    subtitle: short,
    description: text,
    phone: short,
    phoneHref: z
      .string()
      .regex(/^\+[0-9]{7,15}$/, "Международный номер, например +79261164517"),
    links: z.array(z.object({ label: short, url: externalUrl })).max(20),
  }),
  seo: z.object({ title: short, description: short }),
};
export const siteSchema = z.object(sectionSchemas).strict();
export type SiteContent = z.infer<typeof siteSchema>;
export type ImageData = z.infer<typeof imageSchema>;
export type Section = keyof SiteContent;
export const sections: { key: Section; label: string }[] = [
  { key: "hero", label: "Главный экран" },
  { key: "about", label: "Об актрисе" },
  { key: "films", label: "Фильмография" },
  { key: "theatre", label: "Театр" },
  { key: "video", label: "Видео" },
  { key: "gallery", label: "Фотографии" },
  { key: "profile", label: "Анкета и резюме" },
  { key: "contacts", label: "Контакты" },
  { key: "seo", label: "Поисковики" },
];

export function validationMessage(error: z.ZodError): string {
  return error.issues
    .slice(0, 5)
    .map((i) => `${i.path.join(" → ")}: ${i.message}`)
    .join("\n");
}
