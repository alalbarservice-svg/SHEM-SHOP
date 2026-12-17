import { useEffect, useRef, useState } from "react";
import { adminApi } from "../admin-api";
import {
  imageJobs,
  optimizeExisting,
  undoOptimization,
} from "../webp-variants";

const download = (name, data) => {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// Admin panel: one button converts every existing product image (all products, all gallery images).
export function ImageOptimizer() {
  const [products, setProducts] = useState(null);
  const [progress, setProgress] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const stop = useRef(false);
  const load = async () => {
    try {
      setProducts(await adminApi("products"));
    } catch (e) {
      setError(e.message);
    }
  };
  useEffect(() => {
    load();
  }, []);
  const jobs = products ? imageJobs(products) : [];
  const run = async () => {
    setBusy(true);
    setError("");
    setResult(null);
    stop.current = false;
    try {
      const r = await optimizeExisting({
        api: adminApi,
        products,
        onProgress: setProgress,
        shouldStop: () => stop.current,
      });
      setResult(r);
      if (r.done.length)
        download(
          "image-optimization-rollback-" +
            new Date().toISOString().slice(0, 10) +
            ".json",
          r.done,
        );
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };
  const undo = async () => {
    if (
      !window.confirm(
        "להסיר את רשימות הגרסאות הקטנות מכל המוצרים? האתר יחזור להציג את התמונות המקוריות. הקבצים הקטנים נשארים באחסון ללא שימוש.",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      const n = await undoOptimization({ api: adminApi, products });
      setResult({ undone: n });
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const optimized = products
    ? products.filter(
        (p) =>
          !p.archived &&
          (p.imageSet?.length ||
            (p.images || []).some((i) => i.imageSet?.length)),
      ).length
    : 0;
  return (
    <section className="admin-panel">
      <h2>מהירות האתר: אופטימיזציית תמונות</h2>
      {!products && !error && <p>טוען מוצרים...</p>}
      {products && (
        <>
          <p>
            תמונות שממתינות להמרה: <strong>{jobs.length}</strong> (ב-
            {new Set(jobs.map((j) => j.productId)).size} מוצרים). מוצרים שכבר
            מותאמים: <strong>{optimized}</strong>.
          </p>
          <p>
            הכפתור יוצר לכל תמונה עותקים קטנים וקלים (WebP) ושומר אותם לצד
            המקור. התמונות המקוריות לא משתנות ולא נמחקות, והסדר באתר לא משתנה.
            אפשר לעצור ולהמשיך מאוחר יותר. יש להשאיר את הדף פתוח עד הודעת הסיום.
          </p>
        </>
      )}
      <div className="admin-actions">
        <button
          className="admin-primary"
          disabled={busy || !products || jobs.length === 0}
          onClick={run}
        >
          {!products ? "טוען..." : jobs.length ? "המרת כל התמונות" : "כל התמונות כבר מותאמות"}
        </button>
        {busy && progress && (
          <button type="button" onClick={() => (stop.current = true)}>
            עצירה
          </button>
        )}
        {products && optimized > 0 && !busy && (
          <button type="button" onClick={undo}>
            ביטול ההמרה (חזרה למקור)
          </button>
        )}
      </div>
      {progress && (
        <p role="status" aria-live="polite">
          מתקדם: {progress.done} מתוך {progress.total}
          {progress.current ? ` · ${progress.current}` : ""}
        </p>
      )}
      {result?.undone !== undefined && (
        <p role="status">הוסרו רשימות מ-{result.undone} מוצרים.</p>
      )}
      {result?.total !== undefined && (
        <p role="status">
          {result.stopped ? "נעצר. " : "הסתיים. "}הומרו {result.done.length}{" "}
          מתוך {result.total}.
          {result.failed.length > 0 &&
            ` נכשלו ${result.failed.length}: ${result.failed
              .slice(0, 3)
              .map((f) => `${f.name} (${f.error})`)
              .join(
                "; ",
              )}${result.failed.length > 3 ? "..." : ""}. אפשר ללחוץ שוב כדי לנסות רק אותן.`}
          {result.done.length > 0 && " קובץ גיבוי של השינויים ירד למחשב."}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
