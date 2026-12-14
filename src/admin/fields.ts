import type { Section } from "../content-schema";
export interface FieldSpec {
  key: string;
  label: string;
  kind?: "text" | "area" | "image" | "list" | "select" | "check" | "pdf";
  options?: string[];
  fields?: FieldSpec[];
  template?: unknown;
  hint?: string;
}
const f = (
  key: string,
  label: string,
  kind: FieldSpec["kind"] = "text",
): FieldSpec => ({ key, label, kind });
export const emptyPhoto = {
  src: "/photos/1-3-960.webp",
  small: "",
  large: "",
  alt: "Портрет актрисы",
  position: "center top",
};
const list = (
  key: string,
  label: string,
  fields: FieldSpec[],
  template: unknown,
): FieldSpec => ({ key, label, kind: "list", fields, template });
const linkFields = [f("label", "Подпись ссылки"), f("url", "Ссылка https://")];
export const fields: Record<Section, FieldSpec[]> = {
  hero: [
    f("firstName", "Имя"),
    f("lastName", "Фамилия"),
    f("latinName", "Имя латиницей"),
    f("profession", "Профессия"),
    f("city", "Город"),
    f("country", "Страна"),
    f("tagline", "Короткое описание", "area"),
    f("photo", "Главный портрет", "image"),
    list("credits", "Избранная фильмография", [], "Название работы"),
  ],
  about: [
    f("intro", "Представление", "area"),
    list("paragraphs", "Биография", [], "Новый абзац"),
    list(
      "education",
      "Образование",
      [
        f("title", "Учебное заведение"),
        f("detail", "Мастерская, год и подробности", "area"),
      ],
      { title: "Учебное заведение", detail: "" },
    ),
  ],
  films: [
    list(
      "",
      "Работы",
      [
        f("title", "Название проекта"),
        f("role", "Роль"),
        f("year", "Год"),
        {
          ...f("category", "Категория", "select"),
          options: ["Кино", "Сериалы", "Другие работы"],
        },
        f("detail", "Подробности роли"),
      ],
      {
        title: "Новая работа",
        role: "",
        year: String(new Date().getFullYear()),
        category: "Кино",
        detail: "",
      },
    ),
  ],
  theatre: [
    list(
      "",
      "Театральные работы",
      [
        f("title", "Название спектакля"),
        f("role", "Роль и примечание", "area"),
      ],
      { title: "Новый спектакль", role: "" },
    ),
  ],
  video: [
    f("title", "Заголовок"),
    f("subtitle", "Продолжение заголовка"),
    {
      ...f("youtubeId", "ID шоу-рила на YouTube"),
      hint: "11 символов после youtu.be/ или параметра v=. Например: JqpoIFI2ozk",
    },
    f("caption", "Подпись"),
    f("photo", "Обложка видео", "image"),
    list("links", "Дополнительные видео", linkFields, {
      label: "Видеовизитка",
      url: "https://",
    }),
  ],
  gallery: [
    f("title", "Заголовок галереи"),
    list(
      "photos",
      "Фотографии",
      [f("label", "Название"), f("", "Изображение", "image")],
      { ...emptyPhoto, label: "Новый портрет" },
    ),
  ],
  profile: [
    f("title", "Заголовок"),
    f("description", "Описание", "area"),
    f("resume", "Резюме PDF", "pdf"),
    list(
      "facts",
      "Параметры анкеты",
      [f("label", "Параметр"), f("value", "Значение")],
      { label: "Параметр", value: "Значение" },
    ),
    f("skills", "Навыки", "area"),
  ],
  contacts: [
    f("title", "Заголовок"),
    f("subtitle", "Продолжение заголовка"),
    f("description", "Описание", "area"),
    f("phone", "Телефон для отображения"),
    {
      ...f("phoneHref", "Телефон для звонка"),
      hint: "Международный формат без пробелов: +79261164517",
    },
    list("links", "Профили и социальные сети", linkFields, {
      label: "Профиль",
      url: "https://",
    }),
  ],
  seo: [
    f("title", "Заголовок страницы"),
    f("description", "Описание для поисковиков", "area"),
  ],
};
