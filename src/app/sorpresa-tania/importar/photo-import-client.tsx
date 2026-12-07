"use client";

import Script from "next/script";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  createPickingSession,
  deletePickingSession,
  downloadPickedPhotos,
  durationToMilliseconds,
  getPickingSession,
  listPickedMedia,
  PHOTOS_PICKER_SCOPE,
  type PickerSession,
} from "./google-photos-picker";
import { buildPhotoZip } from "./zip";

type GoogleTokenClient = {
  requestAccessToken: (options?: { prompt?: string }) => void;
};

type GoogleIdentity = {
  accounts?: {
    oauth2?: {
      initTokenClient: (options: {
        client_id: string;
        scope: string;
        callback: (response: { access_token?: string; error?: string }) => void;
        error_callback?: (error: { type?: string; message?: string }) => void;
      }) => GoogleTokenClient;
      revoke: (token: string, callback?: () => void) => void;
    };
  };
};

declare global {
  interface Window {
    google?: GoogleIdentity;
  }
}

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_PHOTOS_CLIENT_ID || "509639847173-4mcp04l9apf1mrr51fssd1mseqeabt17.apps.googleusercontent.com";
const MAX_CHOICES = [50, 100, 250, 500, 1000, 2000];

export default function PhotoImportClient() {
  const [scriptReady, setScriptReady] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [maxItemCount, setMaxItemCount] = useState(250);
  const [phase, setPhase] = useState<
    "idle" | "authorizing" | "creating" | "selecting" | "reading" | "zipping" | "ready" | "error"
  >("idle");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [session, setSession] = useState<PickerSession | null>(null);
  const [photoCount, setPhotoCount] = useState(0);
  const [downloadProgress, setDownloadProgress] = useState({ done: 0, total: 0 });
  const [zipBlob, setZipBlob] = useState<Blob | null>(null);
  const [zipName, setZipName] = useState("");
  const tokenRef = useRef<string | null>(null);
  const busyRef = useRef(false);

  const formatBytes = useCallback((bytes: number) => {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }, []);

  const zipSize = useMemo(
    () => (zipBlob ? formatBytes(zipBlob.size) : ""),
    [formatBytes, zipBlob],
  );

  function requestAccessToken(): Promise<string> {
    return new Promise((resolve, reject) => {
      const oauth2 = window.google?.accounts?.oauth2;
      if (!CLIENT_ID || !oauth2) {
        reject(new Error("Falta configurar el cliente OAuth de Google para esta web."));
        return;
      }

      const client = oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope: PHOTOS_PICKER_SCOPE,
        callback: (response) => {
          if (response.error || !response.access_token) {
            reject(new Error(response.error || "Google no devolvió un token de acceso."));
            return;
          }
          tokenRef.current = response.access_token;
          setPermissionGranted(true);
          resolve(response.access_token);
        },
        error_callback: (response) => {
          reject(new Error(response.message || "Google no pudo completar la autorización."));
        },
      });

      client.requestAccessToken();
    });
  }

  async function beginImport() {
    if (busyRef.current) return;
    busyRef.current = true;
    setError("");
    setMessage("");
    setZipBlob(null);
    setZipName("");
    setPhotoCount(0);
    setDownloadProgress({ done: 0, total: 0 });

    try {
      setPhase("authorizing");
      setMessage("Abriendo la autorización limitada a las fotos que selecciones…");
      const token = await requestAccessToken();

      setPhase("creating");
      setMessage("Preparando una sesión temporal de selección…");
      const newSession = await createPickingSession(token, maxItemCount);
      setSession(newSession);

      setPhase("selecting");
      setMessage("Google Fotos se ha abierto. Selecciona tus fotos, toca «Listo» y vuelve aquí.");
    } catch (caught) {
      setPhase("error");
      setError(caught instanceof Error ? caught.message : "No se pudo iniciar la selección.");
    } finally {
      busyRef.current = false;
    }
  }

  async function finishSelection() {
    if (!session || !tokenRef.current || busyRef.current) return;
    busyRef.current = true;
    setError("");
    setZipBlob(null);

    try {
      setPhase("reading");
      setMessage("Comprobando que Google Fotos haya terminado la selección…");
      const start = Date.now();
      const timeoutMs = durationToMilliseconds(session.pollingConfig?.timeoutIn, 15 * 60 * 1000);
      let current = await getPickingSession(tokenRef.current, session.id);

      while (!current.mediaItemsSet && Date.now() - start < timeoutMs) {
        const waitMs = durationToMilliseconds(session.pollingConfig?.pollInterval);
        await new Promise((resolve) => window.setTimeout(resolve, waitMs));
        current = await getPickingSession(tokenRef.current, session.id);
      }

      if (!current.mediaItemsSet) {
        throw new Error("La sesión de selección ha caducado. Inicia una nueva y vuelve a elegir las fotos.");
      }

      const items = await listPickedMedia(tokenRef.current, session.id);
      const imageItems = items.filter((item) =>
        item.mediaFile?.mimeType?.toLowerCase().startsWith("image/"),
      );
      const videosSkipped = items.length - imageItems.length;
      setPhotoCount(imageItems.length);
      setDownloadProgress({ done: 0, total: imageItems.length });

      if (!imageItems.length) {
        throw new Error("No hay fotos en la selección. Los vídeos no se incluyen en el mosaico.");
      }

      const retrieved = await downloadPickedPhotos(
        tokenRef.current,
        imageItems,
        (done, total) => setDownloadProgress({ done, total }),
      );

      setMessage(
        videosSkipped
          ? `Recuperadas ${retrieved.length} fotos. Se omitieron ${videosSkipped} vídeos.`
          : `Recuperadas ${retrieved.length} fotos.`,
      );

      try {
        await deletePickingSession(tokenRef.current, session.id);
      } catch {
        setMessage("Las fotos ya están recuperadas; Google no confirmó el borrado de la sesión temporal.");
      }
      setSession(null);

      setPhase("zipping");
      setMessage("Preparando un único ZIP local con las fotos elegidas…");
      const archive = await buildPhotoZip(retrieved);
      const name = `recuerdos-tania-${new Date().toISOString().slice(0, 10)}.zip`;
      setZipBlob(archive);
      setZipName(name);

      setPhase("ready");
      setMessage(
        "ZIP listo. La web no guarda las fotos en un servidor. Descárgalo y adjúntalo a esta conversación.",
      );
    } catch (caught) {
      setPhase("error");
      setError(caught instanceof Error ? caught.message : "No se pudieron recuperar las fotos.");
      if (session && tokenRef.current) {
        try {
          await deletePickingSession(tokenRef.current, session.id);
        } catch {
          // Google expires abandoned Picker sessions automatically.
        }
      }
      setSession(null);
    } finally {
      busyRef.current = false;
    }
  }

  function downloadZip() {
    if (!zipBlob || !zipName) return;
    const url = URL.createObjectURL(zipBlob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = zipName;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  async function revokeAndClear() {
    if (session && tokenRef.current) {
      try {
        await deletePickingSession(tokenRef.current, session.id);
      } catch {
        // La sesión expira automáticamente si Google no permite borrarla.
      }
    }
    const token = tokenRef.current;
    if (token && window.google?.accounts?.oauth2) {
      window.google.accounts.oauth2.revoke(token, () => undefined);
    }
    tokenRef.current = null;
    setPermissionGranted(false);
    setSession(null);
    setZipBlob(null);
    setZipName("");
    setPhotoCount(0);
    setDownloadProgress({ done: 0, total: 0 });
    setPhase("idle");
    setError("");
    setMessage("Se borró el ZIP de la memoria de esta página y se revocó el permiso de Google. Borra también el archivo descargado cuando ya no lo necesites.");
  }

  const busy = ["authorizing", "creating", "reading", "zipping"].includes(phase);

  return (
    <>
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onLoad={() => setScriptReady(true)}
        onError={() => setError("No se pudo cargar el inicio de sesión de Google.")}
      />
      <main className="min-h-[78vh] px-4 py-10 sm:px-6 sm:py-16">
        <div className="mx-auto max-w-3xl">
          <header className="mt-10 max-w-2xl">
            <p className="eyebrow">Importación privada · paso temporal</p>
            <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">
              Trae aquí los recuerdos que elijas.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-muted sm:text-lg">
              Google Fotos solo compartirá las imágenes que marques. La selección se descarga en este
              navegador, se empaqueta en un ZIP y no se guarda en GitHub ni en un servidor.
            </p>
          </header>

          <section className="mt-10 rounded-[2rem] border border-surface bg-surface p-5 shadow-soft sm:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <label htmlFor="max-items" className="block text-sm font-semibold">
                  ¿Cuántas fotos quieres elegir en esta tanda?
                </label>
                <p className="mt-1 text-sm text-muted">
                  Google permite hasta 2.000 por sesión. En móvil empieza con 50; las tandas grandes pueden llenar la memoria del navegador.
                </p>
              </div>
              <select
                id="max-items"
                value={maxItemCount}
                onChange={(event) => setMaxItemCount(Number(event.target.value))}
                disabled={busy || phase === "selecting"}
                className="min-h-12 rounded-xl border border-surface-strong bg-surface px-4 py-3 text-base font-semibold"
              >
                {MAX_CHOICES.map((count) => (
                  <option key={count} value={count}>
                    {count.toLocaleString("es-ES")} fotos
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={beginImport}
                disabled={!CLIENT_ID || !scriptReady || busy || phase === "selecting"}
                className="min-h-14 flex-1 rounded-full bg-foreground px-6 py-4 text-base font-semibold text-background transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {phase === "authorizing"
                  ? "Esperando a Google…"
                  : phase === "creating"
                    ? "Preparando selección…"
                    : session
                      ? "Crear otra tanda"
                      : "Conectar y elegir fotos"}
              </button>

              {session && (
                <button
                  type="button"
                  onClick={finishSelection}
                  disabled={busy}
                  className="min-h-14 flex-1 rounded-full bg-accent px-6 py-4 text-base font-semibold text-accent-contrast transition hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
                >
                  {phase === "reading"
                    ? "Recuperando fotos…"
                    : phase === "zipping"
                      ? "Creando ZIP…"
                      : "Ya he terminado de elegir"}
                </button>
              )}
            </div>

            {!CLIENT_ID && (
              <p className="mt-4 rounded-xl bg-accent-soft p-4 text-sm leading-6">
                Falta configurar <code>NEXT_PUBLIC_GOOGLE_PHOTOS_CLIENT_ID</code>. La selección no se
                iniciará hasta que Google Cloud y GitHub Actions estén configurados.
              </p>
            )}

            {session && phase === "selecting" && (
              <div className="mt-5 rounded-2xl border border-surface bg-surface-alt p-5">
                <p className="font-semibold">La sesión de Google Fotos está abierta.</p>
                <p className="mt-2 text-sm leading-6 text-muted">
                  Elige tus fotos en la pestaña nueva. Después vuelve aquí y pulsa «Ya he terminado de elegir».
                </p>
                <a
                  href={`${session.pickerUri}/autoclose`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex min-h-11 items-center rounded-full border border-surface-strong px-4 py-2 text-sm font-semibold hover:bg-surface"
                >
                  Abrir Google Fotos
                </a>
              </div>
            )}

            {busy && (
              <div className="mt-5" aria-live="polite">
                <div className="h-2 overflow-hidden rounded-full bg-surface-alt">
                  <div
                    className="h-full rounded-full bg-accent transition-all"
                    style={{
                      width:
                        phase === "reading" && downloadProgress.total
                          ? `${Math.round((downloadProgress.done / downloadProgress.total) * 100)}%`
                          : phase === "zipping"
                            ? "96%"
                            : "28%",
                    }}
                  />
                </div>
                {phase === "reading" && downloadProgress.total > 0 && (
                  <p className="mt-2 text-sm text-muted">
                    {downloadProgress.done} / {downloadProgress.total} fotos
                  </p>
                )}
              </div>
            )}

            {permissionGranted && !busy && phase !== "ready" && (
              <button
                type="button"
                onClick={revokeAndClear}
                className="mt-4 min-h-11 rounded-full border border-surface-strong px-4 py-2 text-sm font-semibold"
              >
                Cancelar y revocar permiso
              </button>
            )}

            {message && (
              <p className="mt-5 rounded-xl bg-accent-soft p-4 text-sm leading-6" aria-live="polite">
                {message}
              </p>
            )}
            {error && (
              <p className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm leading-6 text-red-800" role="alert">
                {error}
              </p>
            )}

            {phase === "ready" && zipBlob && (
              <div className="mt-6 rounded-2xl border border-surface-strong p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-xl font-semibold">El banco ya está preparado</h2>
                  <span className="text-sm text-muted">{photoCount} fotos · {zipSize}</span>
                </div>
                <p className="mt-2 text-sm leading-6 text-muted">
                  Descarga este ZIP y adjúntalo desde el botón + de este mismo chat. Cada tanda genera un ZIP. Después de adjuntarlo,
                  borra el ZIP de Descargas y pulsa «Revocar acceso y borrar copia».
                </p>
                <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={downloadZip}
                    className="min-h-12 rounded-full bg-accent px-5 py-3 font-semibold text-accent-contrast"
                  >
                    Descargar ZIP · {zipSize}
                  </button>
                  <button
                    type="button"
                    onClick={revokeAndClear}
                    className="min-h-12 rounded-full border border-surface-strong px-5 py-3 font-semibold"
                  >
                    Revocar acceso y borrar copia
                  </button>
                </div>
              </div>
            )}
          </section>

          <aside className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              ["01", "Elige en Google Fotos", "La app solo recibe lo que marques."],
              ["02", "ZIP local", "Las fotos no se suben a un servidor ni al repositorio."],
              ["03", "Limpieza", "La sesión de Picker se borra al recuperar la selección."],
            ].map(([number, title, copy]) => (
              <div key={number} className="rounded-2xl border border-surface bg-surface/70 p-4">
                <p className="text-xs font-bold tracking-[0.2em] text-subtle">{number}</p>
                <h2 className="mt-3 font-semibold">{title}</h2>
                <p className="mt-1 text-sm leading-6 text-muted">{copy}</p>
              </div>
            ))}
          </aside>

          <p className="mt-8 text-xs leading-5 text-muted">
            Esta ruta no está enlazada desde el portfolio, pero GitHub Pages es un sitio público. El código
            no contiene credenciales secretas; la autorización ocurre en tu navegador y el token no se guarda.
          </p>
        </div>
      </main>
    </>
  );
}
