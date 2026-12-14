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

const navigation = ["Обо мне", "Фильмография", "Контакты"];
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/cyrillic-400.css";
import "@fontsource/cormorant-garamond/latin-400.css";
import "@fontsource/cormorant-garamond/cyrillic-400.css";
import "./editorial.css";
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
  const fullName = hero.firstName + " " + hero.lastName;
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
    <main>
      <div className="edition" id="cover">
        <header>
          <a className="signature" href="#cover">
            {fullName}
          </a>
          <nav>
            {navigation.map((name, i) => (
              <a key={name} href={"#chapter" + i}>
                {name}
              </a>
            ))}
          </nav>
        </header>
        <div className="spread">
          <div className="lead-copy">
            <p>
              {hero.profession}　 /　 {hero.city}
            </p>
            <h1>
              {hero.latinName.split(" ")[0]}
              <br />
              {hero.latinName.split(" ").slice(1).join(" ")}
            </h1>
            <button onClick={() => setPlaying(true)}>
              <span>
                <Play size={19} fill="currentColor" />
              </span>
              Смотреть шоу-рил
            </button>
          </div>
          <figure>
            <Photo photo={hero.photo} priority />
            <figcaption>
              {hero.latinName}　 /　 {hero.profession}
            </figcaption>
          </figure>
        </div>
        <div className="folio">
          <a href="#chapter0">↓　Обо мне</a>
          <a href={assetPath(profile.resume)} download>
            Резюме PDF　↗
          </a>
        </div>
      </div>
      {navigation.map((name, sectionIndex) => {
        const sectionId = "chapter" + sectionIndex;
        const sectionBody = (
          <section className="section-content" id={sectionId}>
            <header className="section-header">
              <span className="section-kicker">
                {hero.latinName} / {String(sectionIndex + 1).padStart(2, "0")}
              </span>
              <h2>{name}</h2>
            </header>
            {sectionIndex === 0 && (
              <>
                <div className="bio-heading">
                  <div>
                    <p className="bio-intro">{about.intro}</p>
                  </div>
                  <p className="bio-tagline">{hero.tagline}</p>
                </div>
                <div className="bio-layout">
                  <div className="bio-copy">
                    {about.paragraphs.map((text, i) => (
                      <p key={i}>{text}</p>
                    ))}
                    <a
                      className="section-link"
                      href={assetPath(profile.resume)}
                      download
                    >
                      Скачать резюме PDF <Download size={18} />
                    </a>
                  </div>
                  <div className="education">
                    <h3>Образование</h3>
                    {about.education.map((item, i) => (
                      <p key={i}>
                        {item.title}
                        <small>{item.detail}</small>
                      </p>
                    ))}
                  </div>
                </div>
                <div className="section-subheading">
                  <h3>{gallery.title}</h3>
                  <span>
                    {String(gallery.photos.length).padStart(2, "0")} фотографий
                  </span>
                </div>
                <div className="portrait-grid">
                  {gallery.photos.map((item, i) => (
                    <button
                      key={i}
                      onClick={() => setPhoto(i)}
                      aria-label={`Открыть фото: ${item.alt}`}
                    >
                      <Photo photo={item} />
                      <span className="photo-hover">
                        <ArrowUpRight size={22} />
                      </span>
                    </button>
                  ))}
                </div>
                <div className="casting-layout">
                  <div>
                    <h3>{profile.title}</h3>
                    <p>{profile.description}</p>
                  </div>
                  <div>
                    <dl className="casting-facts">
                      {profile.facts.map(({ label, value }, i) => (
                        <div key={i}>
                          <dt>{label}</dt>
                          <dd>{value}</dd>
                        </div>
                      ))}
                    </dl>
                    <h4>Навыки</h4>
                    <p>{profile.skills}</p>
                  </div>
                </div>
              </>
            )}
            {sectionIndex === 1 && (
              <>
                <div className="work-intro">
                  <button
                    className="section-link"
                    onClick={() => setPlaying(true)}
                  >
                    <Play size={18} /> Смотреть шоу-рил{" "}
                    <ArrowUpRight size={18} />
                  </button>
                  <a
                    className="section-link"
                    href={assetPath(profile.resume)}
                    download
                  >
                    Резюме PDF <Download size={18} />
                  </a>
                </div>
                <div className="featured-credits">
                  {hero.credits.map((title, i) => (
                    <span key={i}>{title}</span>
                  ))}
                </div>
                <div className="film-toolbar">
                  <div className="film-filters" aria-label="Категории работ">
                    {["Все", "Кино", "Сериалы", "Другие работы"].map((v) => (
                      <button
                        key={v}
                        aria-pressed={filter === v}
                        onClick={() => setFilter(v)}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                  <span>{selected.length} работ</span>
                </div>
                <div className="film-table">
                  {selected.map((item, i) => (
                    <article className="film-row" key={i}>
                      <span>{item.year}</span>
                      <div>
                        <h3>{item.title}</h3>
                        <small>{item.category}</small>
                      </div>
                      <p>
                        {item.role}
                        {item.detail && (
                          <small>{item.detail.replaceAll("_", " · ")}</small>
                        )}
                      </p>
                    </article>
                  ))}
                </div>
                {theatre.length > 0 && (
                  <div className="theatre">
                    <h3>Театральные работы</h3>
                    {theatre.map((item, i) => (
                      <div key={i}>
                        <h4>{item.title}</h4>
                        <p>{item.role}</p>
                      </div>
                    ))}
                  </div>
                )}
                <section className="showreel-section">
                  <h3>
                    {video.title} {video.subtitle}
                  </h3>
                  <button
                    className="showreel-cover"
                    onClick={() => setPlaying(true)}
                    aria-label="Смотреть шоу-рил"
                  >
                    <Photo photo={video.photo} />
                    <span>
                      <Play size={30} />
                      <span>Шоу-рил</span>
                    </span>
                  </button>
                  <p>{video.caption}</p>
                  <div className="video-links">
                    {[
                      ...video.links,
                      { label: "Смотреть на YouTube", url: youtube },
                    ].map((link, i) => (
                      <a
                        className="section-link"
                        key={i}
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {link.label} <ArrowUpRight size={17} />
                      </a>
                    ))}
                  </div>
                </section>
              </>
            )}
            {sectionIndex === 2 && (
              <div className="contacts-layout">
                <div>
                  <h3>
                    {contacts.title}
                    <br />
                    {contacts.subtitle}
                  </h3>
                  <p>{contacts.description}</p>
                  <a
                    className="contact-phone"
                    href={`tel:${contacts.phoneHref}`}
                  >
                    {contacts.phone} <ArrowUpRight size={26} />
                  </a>
                  <p className="contact-location">
                    {hero.city}, {hero.country}
                  </p>
                </div>
                <div className="contact-socials">
                  {socials.map((link, i) => (
                    <a href={link.url} key={i} target="_blank" rel="noreferrer">
                      {link.label} <ArrowUpRight size={22} />
                    </a>
                  ))}
                  <a href={assetPath(profile.resume)} download>
                    Резюме PDF <Download size={22} />
                  </a>
                </div>
              </div>
            )}
            {sectionIndex === 2 && (
              <footer className="section-footer">
                <span>
                  © {new Date().getFullYear()} {hero.latinName}
                </span>
                <a href="#cover">Наверх ↑</a>
              </footer>
            )}
          </section>
        );
        return (
          <div className={"story story-" + sectionIndex} key={name}>
            {sectionBody}
          </div>
        );
      })}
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
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}`}
              title={`Шоу-рил — ${fullName}`}
              allow="encrypted-media; fullscreen; picture-in-picture"
              allowFullScreen
            />
            <a href={youtube} target="_blank" rel="noreferrer">
              Открыть на YouTube <ArrowUpRight size={17} />
            </a>
          </div>
        </Modal>
      )}
    </main>
  );
}
