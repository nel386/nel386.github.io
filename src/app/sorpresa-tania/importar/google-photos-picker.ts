export const PHOTOS_PICKER_SCOPE =
  "https://www.googleapis.com/auth/photospicker.mediaitems.readonly";

const API_ROOT = "https://photospicker.googleapis.com/v1";

export type PickerSession = {
  id: string;
  pickerUri: string;
  expireTime?: string;
  mediaItemsSet?: boolean;
  pollingConfig?: {
    pollInterval?: string;
    timeoutIn?: string;
  };
};

export type PickedMediaItem = {
  id: string;
  mediaFile?: {
    baseUrl?: string;
    filename?: string;
    mimeType?: string;
  };
};

export type PickedPhoto = {
  name: string;
  blob: Blob;
  mimeType: string;
};

function withAuth(token: string): HeadersInit {
  return { Authorization: `Bearer ${token}` };
}

async function parseResponse<T>(response: Response): Promise<T> {
  const body = await response.text();
  let payload: unknown;

  try {
    payload = body ? JSON.parse(body) : {};
  } catch {
    payload = { error: { message: body || response.statusText } };
  }

  if (!response.ok) {
    const message =
      typeof payload === "object" &&
      payload !== null &&
      "error" in payload &&
      typeof payload.error === "object" &&
      payload.error !== null &&
      "message" in payload.error
        ? String(payload.error.message)
        : `Google Photos respondió con HTTP ${response.status}.`;
    throw new Error(message);
  }

  return payload as T;
}

export async function createPickingSession(
  token: string,
  maxItemCount: number,
): Promise<PickerSession> {
  const response = await fetch(`${API_ROOT}/sessions`, {
    method: "POST",
    headers: {
      ...withAuth(token),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      pickingConfig: { maxItemCount: String(maxItemCount) },
    }),
  });

  return parseResponse<PickerSession>(response);
}

export async function getPickingSession(
  token: string,
  sessionId: string,
): Promise<PickerSession> {
  const response = await fetch(
    `${API_ROOT}/sessions/${encodeURIComponent(sessionId)}`,
    { headers: withAuth(token) },
  );

  return parseResponse<PickerSession>(response);
}

export async function listPickedMedia(
  token: string,
  sessionId: string,
): Promise<PickedMediaItem[]> {
  const allItems: PickedMediaItem[] = [];
  let pageToken: string | undefined;

  do {
    const params = new URLSearchParams({
      sessionId,
      pageSize: "100",
    });
    if (pageToken) params.set("pageToken", pageToken);

    const response = await fetch(`${API_ROOT}/mediaItems?${params}`, {
      headers: withAuth(token),
    });
    const page = await parseResponse<{
      mediaItems?: PickedMediaItem[];
      nextPageToken?: string;
    }>(response);

    allItems.push(...(page.mediaItems ?? []));
    pageToken = page.nextPageToken;
  } while (pageToken);

  return allItems;
}

export async function downloadPickedPhotos(
  token: string,
  items: PickedMediaItem[],
  onProgress: (completed: number, total: number) => void,
): Promise<PickedPhoto[]> {
  const photos = items.filter((item) =>
    item.mediaFile?.mimeType?.toLowerCase().startsWith("image/"),
  );
  const results: PickedPhoto[] = [];
  let completed = 0;
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < photos.length) {
      const currentIndex = nextIndex++;
      const item = photos[currentIndex];
      const mediaFile = item.mediaFile;
      if (!mediaFile?.baseUrl) {
        completed += 1;
        onProgress(completed, photos.length);
        continue;
      }

      const response = await fetch(`${mediaFile.baseUrl}=d`, {
        headers: withAuth(token),
      });
      if (!response.ok) {
        throw new Error(
          `No se pudo descargar “${mediaFile.filename || "una foto"}” (HTTP ${response.status}).`,
        );
      }

      const blob = await response.blob();
      const originalName = mediaFile.filename || `recuerdo-${currentIndex + 1}.jpg`;
      const safeName = originalName
        .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")
        .trim()
        .slice(0, 160);

      results[currentIndex] = {
        name: `${String(currentIndex + 1).padStart(4, "0")}-${safeName || "recuerdo.jpg"}`,
        blob,
        mimeType: mediaFile.mimeType || blob.type || "image/jpeg",
      };

      completed += 1;
      onProgress(completed, photos.length);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(4, photos.length) }, () => worker()),
  );

  return results.filter(Boolean);
}

export async function deletePickingSession(
  token: string,
  sessionId: string,
): Promise<void> {
  const response = await fetch(
    `${API_ROOT}/sessions/${encodeURIComponent(sessionId)}`,
    { method: "DELETE", headers: withAuth(token) },
  );

  if (!response.ok && response.status !== 404) {
    const body = await response.text();
    throw new Error(body || `No se pudo borrar la sesión (HTTP ${response.status}).`);
  }
}

export function durationToMilliseconds(duration?: string, fallbackMs = 3000): number {
  if (!duration) return fallbackMs;
  const seconds = Number.parseFloat(duration.replace(/s$/, ""));
  if (!Number.isFinite(seconds) || seconds <= 0) return fallbackMs;
  return Math.max(1000, seconds * 1000);
}
