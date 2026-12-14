import React, { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
import Portfolio from "./Portfolio";
import content from "./data/site.json";
import type { SiteContent } from "./content-schema";

const AdminPage = lazy(() => import("./admin/AdminPage"));
function Root() {
  const [route, setRoute] = useState(window.location.hash);
  const dirty = useRef(false);
  useEffect(() => {
    const change = () => {
      const next = window.location.hash;
      if (
        route === "#/admin" &&
        next !== route &&
        dirty.current &&
        !window.confirm("Есть несохранённые изменения. Покинуть редактор?")
      ) {
        history.replaceState(null, "", "#/admin");
        return;
      }
      if (next !== "#/admin") dirty.current = false;
      setRoute(next);
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, [route]);
  const [preview] = useState<SiteContent | null>(() => {
    if (window.location.hash !== "#/preview") return null;
    try {
      return JSON.parse(sessionStorage.getItem("sandra-preview") || "null");
    } catch {
      return null;
    }
  });
  if (route === "#/admin")
    return (
      <Suspense fallback={<p className="admin-loading">Открываем редактор…</p>}>
        <AdminPage
          onDirty={(value) => {
            dirty.current = value;
          }}
        />
      </Suspense>
    );
  return (
    <>
      {preview && (
        <div className="preview-banner">
          Предпросмотр черновика — изменения ещё не опубликованы
        </div>
      )}
      <Portfolio content={preview || (content as SiteContent)} />
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
);
