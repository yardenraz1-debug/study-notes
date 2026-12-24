"use client";

// Draws a PDF inside the app with pdf.js. Phones (Chrome on Android) can't show a PDF in a frame,
// so every page is drawn on a canvas. Only pages near the screen are drawn, to save memory.
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";

const ZOOMS = [1, 1.35, 1.75, 2.25, 3];

export function PdfViewer({ url }: { url: string }) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [ratio, setRatio] = useState(1.414);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [zoom, setZoom] = useState(0);
  const [page, setPage] = useState(1);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let gone = false;
    let task: PDFDocumentLoadingTask | null = null;
    (async () => {
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
      if (gone) return;
      task = pdfjs.getDocument({ url, disableRange: true, disableStream: true });
      const loaded = await task.promise;
      const box = (await loaded.getPage(1)).getViewport({ scale: 1 });
      if (gone) return;
      setRatio(box.height / box.width);
      setDoc(loaded);
    })().catch((e) => {
      if (gone) return;
      console.error(e);
      setFailed(true);
    });
    return () => {
      gone = true;
      void task?.destroy();
    };
  }, [url, attempt]);

  // The page number follows the scroll.
  useEffect(() => {
    const el = scroller.current;
    if (!el || !doc) return;
    const update = () => {
      const middle = el.getBoundingClientRect().top + el.clientHeight / 2;
      const pages = Array.from(el.querySelectorAll<HTMLElement>("[data-page]"));
      const now = pages.find((p) => p.getBoundingClientRect().bottom >= middle) ?? pages.at(-1);
      if (now) setPage(Number(now.dataset.page));
    };
    el.addEventListener("scroll", update, { passive: true });
    return () => el.removeEventListener("scroll", update);
  }, [doc]);

  function go(n: number) {
    scroller.current?.querySelector(`[data-page="${n}"]`)?.scrollIntoView({ block: "start" });
  }

  function changeZoom(next: number) {
    const el = scroller.current;
    const y = el ? (el.scrollTop + el.clientHeight / 2) / el.scrollHeight : 0;
    setZoom(next);
    // Stay on the same spot, and in the middle of the page, after the new size is laid out.
    requestAnimationFrame(() => {
      if (!el) return;
      el.scrollTop = y * el.scrollHeight - el.clientHeight / 2;
      el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    });
  }

  if (failed)
    return (
      <div className="pdf-note" role="alert">
        <p>ה-PDF לא נטען. בדוק את החיבור ונסה שוב.</p>
        <button onClick={() => { setFailed(false); setAttempt((n) => n + 1); }}>לנסות שוב</button>
      </div>
    );

  return (
    <div className="pdf-viewer">
      <div className="pdf-tools">
        <button aria-label="הקטנה" disabled={zoom === 0} onClick={() => changeZoom(zoom - 1)}>-</button>
        <button aria-label="הגדלה" disabled={zoom === ZOOMS.length - 1} onClick={() => changeZoom(zoom + 1)}>+</button>
        <span className="flex-1" />
        {doc && (
          <select aria-label="מעבר לעמוד" value={page} onChange={(e) => go(Number(e.target.value))}>
            {Array.from({ length: doc.numPages }, (_, i) => <option key={i} value={i + 1}>{`עמוד ${i + 1} מתוך ${doc.numPages}`}</option>)}
          </select>
        )}
      </div>
      <div className="pdf-scroll" dir="ltr" ref={scroller} tabIndex={0} role="region" aria-label="המסמך">
        {doc
          ? Array.from({ length: doc.numPages }, (_, i) => <Page key={i} doc={doc} n={i + 1} ratio={ratio} zoom={ZOOMS[zoom]} root={scroller} />)
          : <p className="pdf-note" dir="rtl" role="status">טוען את ה-PDF...</p>}
      </div>
    </div>
  );
}

function Page({ doc, n, ratio, zoom, root }: {
  doc: PDFDocumentProxy; n: number; ratio: number; zoom: number; root: React.RefObject<HTMLDivElement | null>;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [shape, setShape] = useState(ratio);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = holder.current;
    if (!el) return;
    const seen = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { root: root.current, rootMargin: "100% 0px" });
    const size = new ResizeObserver(() => setWidth(el.clientWidth));
    seen.observe(el);
    size.observe(el);
    return () => {
      seen.disconnect();
      size.disconnect();
    };
  }, [root]);

  useEffect(() => {
    const el = holder.current;
    if (!el || !near || !width) return;
    let gone = false;
    let task: RenderTask | null = null;
    const canvas = document.createElement("canvas");
    (async () => {
      const p = await doc.getPage(n);
      if (gone) return;
      const base = p.getViewport({ scale: 1 });
      setShape(base.height / base.width);
      // Sharp on phone screens, but never above about 8 million pixels per page.
      const sharp = Math.min(window.devicePixelRatio || 1, 3);
      const scale = Math.min((width / base.width) * sharp, Math.sqrt(8e6 / (base.width * base.height)));
      const viewport = p.getViewport({ scale });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      task = p.render({ canvas, viewport });
      await task.promise;
      if (!gone) el.replaceChildren(canvas);
    })().catch((e) => {
      if (!gone) console.error(e);
    });
    return () => {
      gone = true;
      task?.cancel();
    };
  }, [doc, n, near, width]);

  // Free the memory of pages far from the screen.
  useEffect(() => {
    if (!near) holder.current?.replaceChildren();
  }, [near]);

  return <div ref={holder} data-page={n} className="pdf-sheet" role="img" aria-label={`עמוד ${n}`} style={{ width: `${zoom * 100}%`, aspectRatio: `1 / ${shape}` }} />;
}
