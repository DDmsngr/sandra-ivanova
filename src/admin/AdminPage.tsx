import { useEffect, useRef, useState } from "react";
import {
  Eye,
  Save,
  RotateCcw,
  LogOut,
  Download,
  LockKeyhole,
} from "lucide-react";
import {
  sections,
  siteSchema,
  validationMessage,
  type Section,
  type SiteContent,
} from "../content-schema";
import {
  ApiError,
  authenticate,
  configured,
  loadContent,
  localMode,
  saveContent,
} from "./api";
import { fields } from "./fields";
import Editor from "./Editor";
import "./admin.css";
import "@fontsource/cormorant-garamond/cyrillic-400.css";
import "@fontsource/cormorant-garamond/latin-400.css";
import "@fontsource/manrope/cyrillic-400.css";
import "@fontsource/manrope/latin-400.css";

const namespace = `sandra-admin:${import.meta.env.VITE_API_URL || "local"}`;
const TOKEN = namespace + ":session",
  DRAFT = namespace + ":draft";
export default function AdminPage({
  onDirty,
}: {
  onDirty: (value: boolean) => void;
}) {
  const [password, setPassword] = useState(""),
    [token, setToken] = useState("");
  const [data, setData] = useState<SiteContent | null>(null),
    [initial, setInitial] = useState(""),
    [sha, setSha] = useState("");
  const [tab, setTab] = useState<Section>("hero"),
    [busy, setBusy] = useState(false),
    [uploading, setUploading] = useState(false);
  const [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const urls = useRef<string[]>([]);
  const dirty = !!data && JSON.stringify(data) !== initial;
  const locked = busy || uploading;
  const original = initial ? (JSON.parse(initial) as SiteContent) : null;
  useEffect(
    () => () => {
      urls.current.forEach((url) => URL.revokeObjectURL(url));
    },
    [],
  );
  useEffect(() => {
    onDirty(dirty);
  }, [dirty, onDirty]);
  useEffect(() => {
    if (!data) return;
    if (!dirty) {
      sessionStorage.removeItem(DRAFT);
      return;
    }
    try {
      sessionStorage.setItem(DRAFT, JSON.stringify({ data, initial, sha }));
    } catch {
      /* In-memory editing still works when storage is full. */
    }
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [data, dirty, initial, sha]);
  useEffect(() => {
    document.title = "Редактор сайта — Сандра Иванова";
  }, []);

  async function open(session: string, restore = true) {
    const result = await loadContent(session);
    let draft: { data: SiteContent; initial: string; sha: string } | null =
      null;
    if (restore) {
      try {
        const saved = JSON.parse(sessionStorage.getItem(DRAFT) || "null");
        if (
          saved?.data &&
          typeof saved.sha === "string" &&
          typeof saved.initial === "string" &&
          siteSchema.safeParse(JSON.parse(saved.initial)).success
        )
          draft = saved;
      } catch {
        /* Ignore invalid recovery records. */
      }
    }
    setToken(session);
    sessionStorage.setItem(TOKEN, session);
    setData(draft?.data || result.content);
    setInitial(draft?.initial || JSON.stringify(result.content));
    setSha(draft?.sha || result.sha);
    if (draft)
      setNotice(
        draft.sha === result.sha
          ? "Восстановлен несохранённый черновик."
          : "Восстановлен черновик, но сайт уже изменился. Скачайте черновик перед загрузкой актуальной версии.",
      );
  }
  useEffect(() => {
    let active = true;
    const saved = sessionStorage.getItem(TOKEN);
    if (!saved) return;
    setBusy(true);
    loadContent(saved)
      .then((result) => {
        if (!active) return;
        setToken(saved);
        setData(result.content);
        setInitial(JSON.stringify(result.content));
        setSha(result.sha);
        try {
          const draft = JSON.parse(sessionStorage.getItem(DRAFT) || "null");
          if (
            draft?.data &&
            siteSchema.safeParse(JSON.parse(draft.initial)).success
          ) {
            setData(draft.data);
            setInitial(draft.initial);
            setSha(draft.sha);
            setNotice(
              draft.sha === result.sha
                ? "Восстановлен несохранённый черновик."
                : "Сайт изменился. Ваш черновик сохранён — скачайте его перед обновлением данных.",
            );
          }
        } catch {}
      })
      .catch((err) => {
        if (active) {
          if (err instanceof ApiError && err.status === 401)
            sessionStorage.removeItem(TOKEN);
          setError(err.message);
        }
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, []);
  async function login(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await authenticate(password);
      await open(result.token);
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка входа");
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (!data) return;
    const valid = siteSchema.safeParse(data);
    if (!valid.success) {
      setError(validationMessage(valid.error));
      return;
    }
    const snapshot = JSON.stringify(valid.data);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await saveContent(token, valid.data, sha);
      setSha(result.sha);
      setData(valid.data);
      setInitial(snapshot);
      sessionStorage.removeItem(DRAFT);
      setNotice(
        localMode
          ? "Сохранено в проекте. Откройте сайт, чтобы увидеть изменения."
          : "Изменения сохранены. Обновление сайта появится после успешной сборки и публикации.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка сохранения");
    } finally {
      setBusy(false);
    }
  }
  function preview() {
    const valid = siteSchema.safeParse(data);
    if (!valid.success) {
      setError(validationMessage(valid.error));
      return;
    }
    sessionStorage.setItem(
      "sandra-preview",
      JSON.stringify(valid.data, (_key, value) =>
        typeof value === "string" && previews[value] ? previews[value] : value,
      ),
    );
    const win = window.open(`${import.meta.env.BASE_URL}#/preview`, "_blank");
    if (!win)
      setError(
        "Браузер заблокировал предпросмотр. Разрешите открытие новой вкладки.",
      );
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "sandra-content-draft.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function revert() {
    if (!data || !original || !confirm("Отменить изменения текущего раздела?"))
      return;
    const next = { ...data, [tab]: original[tab] };
    setData(next);
    if (JSON.stringify(next) === initial) sessionStorage.removeItem(DRAFT);
  }
  async function reload() {
    if (
      dirty &&
      !confirm(
        "Загрузить сохранённую версию и удалить текущий черновик? Сначала скачайте его, если он нужен.",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      await open(token, false);
      sessionStorage.removeItem(DRAFT);
      setNotice("Загружена актуальная версия.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка загрузки");
    } finally {
      setBusy(false);
    }
  }
  function logout() {
    if (
      dirty &&
      !confirm(
        "Выйти из редактора? Черновик останется в этой вкладке для следующего входа.",
      )
    )
      return;
    sessionStorage.removeItem(TOKEN);
    setToken("");
    setPassword("");
    setData(null);
    setInitial("");
    setError("");
    setNotice("");
    onDirty(false);
  }
  if (!token || !data)
    return (
      <div className="admin-shell admin-login">
        <a href={import.meta.env.BASE_URL} className="admin-back">
          ← На сайт
        </a>
        <form onSubmit={login}>
          <LockKeyhole size={28} />
          <p className="admin-eyebrow">Сандра Иванова / Управление сайтом</p>
          <h1>
            Ваш сайт.
            <br />
            <em>Ваши изменения.</em>
          </h1>
          <p>
            {localMode
              ? "Локальный редактор сохраняет изменения в файлы проекта на этом компьютере."
              : "Войдите, чтобы редактировать сайт."}
          </p>
          {!localMode && (
            <label className="admin-field">
              Пароль
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={busy}
              />
            </label>
          )}
          <button
            className="admin-button primary"
            disabled={!configured || busy || (!localMode && !password)}
          >
            {busy ? "Подключаемся…" : localMode ? "Открыть редактор" : "Войти"}
          </button>
          {!configured && (
            <p className="admin-error">
              Подключение к опубликованному сайту ещё не настроено. См.
              ADMIN.md.
            </p>
          )}
          {error && (
            <p className="admin-error" role="alert">
              {error}
            </p>
          )}
        </form>
      </div>
    );
  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div>
          <p className="admin-eyebrow">Редактор сайта</p>
          <h1>
            Сандра Иванова<span>{localMode ? "Локально" : "Сайт"}</span>
          </h1>
        </div>
        <div className="admin-actions">
          <button
            className="admin-button secondary"
            onClick={preview}
            disabled={locked}
          >
            <Eye size={16} /> Предпросмотр
          </button>
          <button
            className="admin-button secondary"
            onClick={logout}
            disabled={locked}
          >
            <LogOut size={16} /> Выйти
          </button>
        </div>
      </header>
      <div className="admin-layout">
        <aside>
          <nav aria-label="Разделы редактора">
            {sections.map((s) => (
              <button
                key={s.key}
                aria-current={tab === s.key ? "page" : undefined}
                onClick={() => setTab(s.key)}
                disabled={locked}
              >
                {s.label}
                {original &&
                  JSON.stringify(data[s.key]) !==
                    JSON.stringify(original[s.key]) && (
                    <span aria-label="Есть изменения">●</span>
                  )}
              </button>
            ))}
          </nav>
          <a href={import.meta.env.BASE_URL} target="_blank" rel="noreferrer">
            Открыть сайт ↗
          </a>
          <button
            onClick={download}
            className="admin-button secondary"
            disabled={locked}
          >
            <Download size={15} /> Скачать черновик
          </button>
          <button onClick={reload} className="admin-reload" disabled={locked}>
            Загрузить сохранённую версию
          </button>
        </aside>
        <main className="admin-main">
          <div className="admin-section-heading">
            <span className="admin-eyebrow">
              {String(sections.findIndex((s) => s.key === tab) + 1).padStart(
                2,
                "0",
              )}{" "}
              / Контент
            </span>
            <h2>{sections.find((s) => s.key === tab)?.label}</h2>
            <p>Изменения можно проверить в предпросмотре перед сохранением.</p>
          </div>
          {error && (
            <div className="admin-error" role="alert">
              {error}
            </div>
          )}
          {notice && (
            <div className="admin-notice" role="status">
              {notice}
            </div>
          )}
          <fieldset disabled={locked}>
            <Editor
              fields={fields[tab]}
              value={data[tab]}
              onChange={(value) => setData({ ...data, [tab]: value })}
              token={token}
              onBusy={setUploading}
              previews={previews}
              onPreview={(url, preview) => {
                urls.current.push(preview);
                setPreviews((prev) => ({ ...prev, [url]: preview }));
              }}
            />
          </fieldset>
        </main>
      </div>
      <div className="admin-savebar">
        <span>
          {uploading
            ? "Загрузка файла…"
            : dirty
              ? "● Есть несохранённые изменения"
              : "Все изменения сохранены"}
        </span>
        <div>
          <button
            className="admin-button secondary"
            onClick={revert}
            disabled={
              locked ||
              !original ||
              JSON.stringify(data[tab]) === JSON.stringify(original[tab])
            }
          >
            <RotateCcw size={16} /> Отменить в разделе
          </button>
          <button
            className="admin-button primary"
            onClick={save}
            disabled={locked || !dirty}
          >
            <Save size={16} />
            {busy ? "Сохраняем…" : "Сохранить всё"}
          </button>
        </div>
      </div>
    </div>
  );
}
