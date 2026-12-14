import { useId, useState } from "react";
import { ArrowDown, ArrowUp, Trash2, Plus, Upload } from "lucide-react";
import { type FieldSpec } from "./fields";
import { type ImageData } from "../content-schema";
import { assetPath } from "../paths";
import { uploadFile } from "./api";

interface Props {
  fields: FieldSpec[];
  value: unknown;
  onChange: (value: unknown) => void;
  token: string;
  onBusy: (busy: boolean) => void;
  previews: Record<string, string>;
  onPreview: (url: string, preview: string) => void;
}
export default function Editor(props: Props) {
  return (
    <div className="editor-fields">
      {props.fields.map((spec) => (
        <Field key={spec.key} {...props} spec={spec} />
      ))}
    </div>
  );
}
function Field(props: Props & { spec: FieldSpec }) {
  const { spec, value, onChange } = props,
    id = useId();
  const fieldValue = spec.key
    ? (value as Record<string, unknown>)[spec.key]
    : value;
  const update = (next: unknown) =>
    onChange(spec.key ? { ...(value as object), [spec.key]: next } : next);
  if (spec.kind === "image")
    return (
      <ImageField
        {...props}
        value={fieldValue}
        onChange={update}
        label={spec.label}
      />
    );
  if (spec.kind === "pdf")
    return (
      <div className="admin-field">
        <span>{spec.label}</span>
        <a
          href={assetPath(String(fieldValue))}
          target="_blank"
          rel="noreferrer"
        >
          Открыть текущее резюме ↗
        </a>
        <FileUpload {...props} pdf onFile={(url) => update(url)} />
        <small>
          PDF заменяется отдельно. После изменения биографии или работ загрузите
          актуальное резюме.
        </small>
      </div>
    );
  if (spec.kind === "list") {
    const items = fieldValue as unknown[];
    const move = (from: number, to: number) => {
      const copy = [...items];
      [copy[from], copy[to]] = [copy[to], copy[from]];
      update(copy);
    };
    return (
      <section className="editor-list">
        <div className="list-title">
          <h3>{spec.label}</h3>
          <span>{items.length}</span>
        </div>
        {items.map((item, index) => {
          const title =
            typeof item === "string"
              ? item
              : String(
                  (item as Record<string, unknown>).title ||
                    (item as Record<string, unknown>).label ||
                    `Запись ${index + 1}`,
                );
          return (
            <details
              className="editor-item"
              key={index}
              open={items.length < 5 ? true : undefined}
            >
              <summary>
                <span>
                  {index + 1}. {title || "Без названия"}
                </span>
              </summary>
              <div className="item-body">
                <div className="item-actions">
                  <button
                    type="button"
                    title="Выше"
                    aria-label={`Поднять запись ${index + 1}`}
                    disabled={index === 0}
                    onClick={() => move(index, index - 1)}
                  >
                    <ArrowUp size={17} />
                  </button>
                  <button
                    type="button"
                    title="Ниже"
                    aria-label={`Опустить запись ${index + 1}`}
                    disabled={index === items.length - 1}
                    onClick={() => move(index, index + 1)}
                  >
                    <ArrowDown size={17} />
                  </button>
                  <button
                    type="button"
                    className="delete-item"
                    aria-label={`Удалить запись ${index + 1}`}
                    onClick={() => {
                      if (confirm(`Удалить «${title}»?`))
                        update(items.filter((_, i) => i !== index));
                    }}
                  >
                    <Trash2 size={16} /> Удалить
                  </button>
                </div>
                {spec.fields?.length ? (
                  <Editor
                    {...props}
                    fields={spec.fields}
                    value={item}
                    onChange={(next) =>
                      update(items.map((old, i) => (i === index ? next : old)))
                    }
                  />
                ) : (
                  <label className="admin-field">
                    Текст
                    <textarea
                      value={String(item)}
                      onChange={(e) =>
                        update(
                          items.map((old, i) =>
                            i === index ? e.target.value : old,
                          ),
                        )
                      }
                    />
                  </label>
                )}
              </div>
            </details>
          );
        })}
        <button
          type="button"
          className="admin-button secondary"
          onClick={() => update([...items, structuredClone(spec.template)])}
        >
          <Plus size={16} /> Добавить: {spec.label.toLowerCase()}
        </button>
      </section>
    );
  }
  return (
    <label
      className={`admin-field ${spec.kind === "check" ? "check-field" : ""}`}
      htmlFor={id}
    >
      <span>{spec.label}</span>
      {spec.kind === "area" ? (
        <textarea
          id={id}
          value={String(fieldValue)}
          onChange={(e) => update(e.target.value)}
        />
      ) : spec.kind === "select" ? (
        <select
          id={id}
          value={String(fieldValue)}
          onChange={(e) => update(e.target.value)}
        >
          {spec.options?.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      ) : spec.kind === "check" ? (
        <input
          id={id}
          type="checkbox"
          checked={!!fieldValue}
          onChange={(e) => update(e.target.checked)}
        />
      ) : (
        <input
          id={id}
          value={String(fieldValue)}
          onChange={(e) => update(e.target.value)}
        />
      )}{" "}
      {spec.hint && <small>{spec.hint}</small>}
    </label>
  );
}
function ImageField(props: Props & { label: string }) {
  const photo = props.value as ImageData;
  return (
    <div className="admin-image">
      <span className="field-label">{props.label}</span>
      <div className="image-editor">
        <img
          src={props.previews[photo.src] || assetPath(photo.src)}
          alt={photo.alt}
          style={{ objectPosition: photo.position }}
        />
        <div>
          <FileUpload
            {...props}
            onFile={(url) =>
              props.onChange({ ...photo, src: url, small: "", large: "" })
            }
          />
          <label className="admin-field">
            Описание изображения
            <input
              value={photo.alt}
              onChange={(e) =>
                props.onChange({ ...photo, alt: e.target.value })
              }
            />
            <small>
              Краткое описание для людей, использующих экранный диктор.
            </small>
          </label>
          <label className="admin-field">
            Кадрирование
            <select
              value={photo.position}
              onChange={(e) =>
                props.onChange({ ...photo, position: e.target.value })
              }
            >
              <option value="center top">Верх кадра</option>
              <option value="center 25%">Портрет — верхняя четверть</option>
              <option value="center center">Центр</option>
              <option value="center bottom">Низ кадра</option>
            </select>
          </label>
        </div>
      </div>
    </div>
  );
}
function FileUpload(
  props: Props & { pdf?: boolean; onFile: (url: string) => void },
) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <div className="file-upload">
      <label className="upload-label">
        <Upload size={16} />
        {busy
          ? "Загружаем…"
          : props.pdf
            ? "Загрузить PDF"
            : "Загрузить фотографию"}
        <input
          type="file"
          aria-label={props.pdf ? "Загрузить PDF" : "Загрузить фотографию"}
          accept={props.pdf ? "application/pdf" : ".jpg,.jpeg,.png,.webp"}
          disabled={busy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setError("");
            setBusy(true);
            props.onBusy(true);
            try {
              const result = await uploadFile(file, props.token, props.pdf);
              props.onPreview(result.url, result.preview);
              props.onFile(result.url);
            } catch (err) {
              setError(err instanceof Error ? err.message : "Ошибка загрузки");
            } finally {
              setBusy(false);
              props.onBusy(false);
            }
          }}
        />
      </label>
      {!props.pdf && (
        <small>
          JPG, PNG, WebP. Фото автоматически уменьшается до 1800 px.
        </small>
      )}
      {error && (
        <p role="alert" className="admin-error">
          {error}
        </p>
      )}
    </div>
  );
}
