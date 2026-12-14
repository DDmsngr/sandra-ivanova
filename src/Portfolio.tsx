import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Download,
  Play,
  X,
} from "lucide-react";
import type { ImageData, SiteContent } from "./content-schema";
import { assetPath } from "./paths";

import "@fontsource/anton/latin-400.css";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/cyrillic-400.css";
import "@fontsource/cormorant-garamond/latin-400.css";
import "@fontsource/cormorant-garamond/cyrillic-400.css";
import "./editorial.css";
const workCount = new Intl.PluralRules("ru");
function workLabel(count: number) {
  switch (workCount.select(count)) {
    case "one":
      return "работа";
    case "few":
      return "работы";
    default:
      return "работ";
  }
}

function Photo({
  photo,
  priority = false,
  className = "",
}: {
  photo: ImageData;
  priority?: boolean;
  className?: string;
}) {
  return (
    <img
      className={className}
      src={assetPath(photo.src)}
      srcSet={
        photo.small && photo.large
          ? `${assetPath(photo.small)} 480w, ${assetPath(photo.src)} 960w, ${assetPath(photo.large)} 1600w`
          : undefined
      }
      sizes="(max-width:640px) 50vw, 33vw"
      alt={photo.alt}
      style={{ objectPosition: photo.position }}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
    />
  );
}

function Modal({
  label,
  children,
  onClose,
  className = "",
  onKey,
}: {
  label: string;
  children: ReactNode;
  onClose: () => void;
  className?: string;
  onKey?: (key: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const active = document.activeElement as HTMLElement | null;
    const element = ref.current;
    element?.showModal();
    close.current?.focus();
    return () => {
      element?.close();
      active?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={label}
      onCancel={onClose}
      onKeyDown={(e) => onKey?.(e.key)}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <button
        ref={close}
        className="overlay-close"
        onClick={onClose}
        aria-label="Закрыть"
      >
        <X size={28} strokeWidth={1.5} />
      </button>
      {children}
    </dialog>
  );
}

export default function Portfolio({ content }: { content: SiteContent }) {
  const { hero, about, films, theatre, video, profile, contacts, gallery } =
    content;
  const [photo, setPhoto] = useState<number | null>(null),
    [playing, setPlaying] = useState(false);
  const [filter, setFilter] = useState("Все");
  const directors: Record<string, string> = {
    "Санькя/2026": "Андрей Богатырёв",
    "Сердце Мира/2018": "Наталия Мещанинова",
  };
  const fullName = hero.firstName + " " + hero.lastName;
  const shortLink = video.links.find(
    (link) => link.url === "https://disk.yandex.ru/i/5QsRCD_S0YEKsg",
  );
  const youtube = `https://youtu.be/${video.youtubeId}`;
  const socials = [...contacts.links, { label: "YouTube", url: youtube }];
  const selected = films.filter(
    (f) => filter === "Все" || f.category === filter,
  );
  useEffect(() => {
    document.title = content.seo.title;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", content.seo.description);
  }, [content.seo]);
  const navigatePhoto = (step: number) =>
    setPhoto((index) =>
      index === null
        ? null
        : (index + step + gallery.photos.length) % gallery.photos.length,
    );

  return (
    <main className="journal">
      <section id="cover">
        <header className="mast">
          <a href="#cover" className="signature">
            {hero.latinName}
          </a>
          <nav>
            {[
              ["chapter1", "Фильмография"],
              ["reel", "Шоурил"],
              ["chapter0", "Обо мне"],
              ["gallery", "Галерея"],
              ["chapter2", "Контакты"],
            ].map(([id, title]) => (
              <a key={id} href={"#" + id}>
                {title}
              </a>
            ))}
          </nav>
          <a href={assetPath(profile.resume)} download>
            Резюме PDF <Download size={15} />
          </a>
        </header>
        <div className="cover-art">
          <svg
            className="headline"
            aria-hidden="true"
            viewBox="0 0 1000 220"
            preserveAspectRatio="none"
          >
            <text
              x="-5"
              y="218"
              textLength="1010"
              lengthAdjust="spacingAndGlyphs"
            >
              PORTFOLIO
            </text>
          </svg>
          <div className="disc" />
          <div className="sitter">
            <Photo
              photo={hero.photo}
              priority
              className={
                hero.photo.src === "/photos/model-2.webp" ? "silhouette" : ""
              }
            />
          </div>
          <div className="byline">
            <span className="micro">
              <b>01</b> / {hero.profession}
            </span>
            <h1>
              {hero.firstName} <br />
              {hero.lastName}
            </h1>
            <p>
              {hero.city}, {hero.country}
            </p>
          </div>
          <div className="actions">
            <p>{hero.tagline}</p>
            <button onClick={() => setPlaying(true)}>
              <Play size={15} fill="currentColor" />
              Смотреть шоурил
            </button>
            <a href="#chapter2">
              Связаться <ArrowUpRight size={18} />
            </a>
          </div>
        </div>
        <div className="imprint">
          <span>{hero.latinName}</span>
          <span>{hero.credits.join("  /  ")}</span>
          <a href="#chapter1">К работам ↓</a>
        </div>
      </section>
      <section id="chapter1" className="spread">
        <div className="folio">
          <span>02 / Фильмография</span>
          <span>
            {films.length} {workLabel(films.length)}
          </span>
        </div>
        <h2>Фильмография</h2>
        <div className="posters">
          {films
            .filter((f) => directors[f.title + "/" + f.year])
            .map((f) => (
              <article key={f.title}>
                <div
                  className={
                    f.title === "Сердце Мира" ? "print heart" : "print"
                  }
                >
                  <small>
                    {f.category} / {f.year}
                  </small>
                  <h3>{f.title}</h3>
                  <small>{fullName}</small>
                </div>
                <p>{f.role}</p>
                <small>Режиссёр — {directors[f.title + "/" + f.year]}</small>
              </article>
            ))}
        </div>
        <div className="filters">
          {["Все", ...new Set(films.map((f) => f.category))].map((item) => (
            <button
              key={item}
              aria-pressed={filter === item}
              onClick={() => setFilter(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <div key={filter}>
          {selected.slice(0, 5).map((f, i) => (
            <Film key={i} item={f} />
          ))}
          {selected.length > 5 && (
            <details>
              <summary>Ещё {selected.length - 5} ↓</summary>
              {selected.slice(5).map((f, i) => (
                <Film key={i} item={f} />
              ))}
            </details>
          )}
        </div>
        {!!theatre.length && (
          <details>
            <summary>Театр / {theatre.length} ↓</summary>
            {theatre.map((f, i) => (
              <div className="role" key={i}>
                <small>{String(i + 1).padStart(2, "0")}</small>
                <strong>{f.title}</strong>
                <span>{f.role}</span>
              </div>
            ))}
          </details>
        )}
      </section>
      <section id="reel" className="spread">
        <div className="folio">
          <span>03 / Шоурил</span>
          <span>{video.caption}</span>
        </div>
        <button
          className="screen"
          onClick={() => setPlaying(true)}
          aria-label="Смотреть шоурил"
        >
          <Photo photo={video.photo} />
          <span>
            {video.title}
            <br />
            {video.subtitle}
          </span>
          <i>
            <Play fill="currentColor" />
          </i>
        </button>
        <div className="links">
          <button className="short-reel" onClick={() => setPlaying(true)}>
            <Play size={15} fill="currentColor" />{" "}
            {shortLink?.label || "Шоурил за 10 секунд"}
          </button>
          {[
            ...video.links.filter((link) => link !== shortLink),
            { label: "YouTube", url: youtube },
          ].map((l) => (
            <a href={l.url} key={l.url} target="_blank" rel="noreferrer">
              {l.label}
              <ArrowUpRight size={17} />
            </a>
          ))}
        </div>
      </section>
      <section id="chapter0" className="spread">
        <div className="folio">
          <span>04 / Обо мне</span>
          <a href={assetPath(profile.resume)} download>
            Резюме PDF <Download size={15} />
          </a>
        </div>
        <div className="bio">
          <div>{gallery.photos[0] && <Photo photo={gallery.photos[0]} />}</div>
          <div>
            <h2>{about.intro}</h2>
            {about.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
            <h3>Образование</h3>
            {about.education.map((e, i) => (
              <p key={i}>
                {e.title}
                <small>{e.detail}</small>
              </p>
            ))}
            <h3>Навыки</h3>
            <p>{profile.skills}</p>
          </div>
        </div>
        <div className="facts">
          <div>
            <h3>{profile.title}</h3>
            <p>{profile.description}</p>
          </div>
          <dl>
            {profile.facts.map((f) => (
              <div key={f.label}>
                <dt>{f.label}</dt>
                <dd>{f.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <section id="gallery" className="spread">
        <div className="folio">
          <span>05 / Галерея</span>
          <span>{gallery.photos.length} фото</span>
        </div>
        <h2>{gallery.title}</h2>
        <div className="stills">
          {gallery.photos.map((item, i) => (
            <button onClick={() => setPhoto(i)} key={i}>
              <Photo photo={item} />
              <span>
                {String(i + 1).padStart(2, "0")} / {item.label}
              </span>
            </button>
          ))}
        </div>
      </section>
      <footer className="spread" id="chapter2">
        <div className="folio">
          <span>06 / Контакты</span>
          <span>
            {hero.city}, {hero.country}
          </span>
        </div>
        <h2>
          {contacts.title} <em>{contacts.subtitle}</em>
        </h2>
        <p>{contacts.description}</p>
        <a className="tel" href={"tel:" + contacts.phoneHref}>
          {contacts.phone}
          <ArrowUpRight />
        </a>
        <div className="links">
          {socials.map((l) => (
            <a href={l.url} key={l.url} target="_blank" rel="noreferrer">
              {l.label}
              <ArrowUpRight size={17} />
            </a>
          ))}
          <a href={assetPath(profile.resume)} download>
            Резюме PDF <Download size={16} />
          </a>
        </div>
        <div className="imprint">
          <span>
            © {new Date().getFullYear()} {hero.latinName}
          </span>
          <a href="#cover">Наверх ↑</a>
        </div>
      </footer>
      {photo !== null && (
        <Modal
          label="Фотогалерея"
          onClose={() => setPhoto(null)}
          className="lightbox-dialog"
          onKey={(key) => {
            if (key === "ArrowRight") navigatePhoto(1);
            if (key === "ArrowLeft") navigatePhoto(-1);
          }}
        >
          <div className="lightbox">
            <img
              src={assetPath(
                gallery.photos[photo].large || gallery.photos[photo].src,
              )}
              alt={gallery.photos[photo].alt}
            />
            <div className="lightbox-controls">
              <button
                onClick={() => navigatePhoto(-1)}
                aria-label="Предыдущее фото"
              >
                <ArrowLeft />
              </button>
              <span>
                {photo + 1} / {gallery.photos.length}
                <small>{gallery.photos[photo].label}</small>
              </span>
              <button
                onClick={() => navigatePhoto(1)}
                aria-label="Следующее фото"
              >
                <ArrowRight />
              </button>
            </div>
          </div>
        </Modal>
      )}
      {playing && (
        <Modal
          label="Шоу-рил"
          onClose={() => setPlaying(false)}
          className="video-dialog"
        >
          <div className="video-modal">
            <video
              src={assetPath("/showreel.mp4")}
              aria-label={`Шоурил за 10 секунд — ${fullName}`}
              controls
              autoPlay
              playsInline
            />
            {shortLink && (
              <a href={shortLink.url} target="_blank" rel="noreferrer">
                Открыть на Яндекс Диске <ArrowUpRight size={17} />
              </a>
            )}
          </div>
        </Modal>
      )}
    </main>
  );
}

function Film({ item }: { item: SiteContent["films"][number] }) {
  return (
    <div className="role">
      <small>{item.year}</small>
      <strong>{item.title}</strong>
      <span>{[item.role, item.detail].filter(Boolean).join(" · ")}</span>
    </div>
  );
}
