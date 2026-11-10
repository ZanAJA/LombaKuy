import type { AIAnswer, ExtractedPoster } from "../types";
import { workspaceRequest } from "./workspace";

export async function askCompetition(id: string, question: string): Promise<AIAnswer> {
  return workspaceRequest<AIAnswer>(`/competitions/${encodeURIComponent(id)}/ask`, "POST", { question });
}

export async function extractPoster(file: File | null, caption = "", additional: File[] = []): Promise<ExtractedPoster> {
  const formData = new FormData();
  if (file) formData.append("poster", file);
  additional.forEach(image => formData.append("poster", image));
  formData.append("caption", caption);
  let res: Response;
  try { res = await fetch("/api/posters/extract", { method: "POST", credentials: "same-origin", body: formData }); }
  catch { throw new Error("Go backend is offline. Start it to enable AI poster extraction."); }
  if (!res.ok) {
    if (res.status === 401) window.dispatchEvent(new Event("workspace-session-expired"));
    let error = "Poster extraction failed";
    try { const body: { error?: string } = await res.json(); error = body.error || error; } catch { /* ignore */ }
    throw new Error(error);
  }
  return await res.json() as ExtractedPoster;
}


export interface InstagramImport { url: string; username: string; caption: string; images: string[]; warnings: string[] }
export function importInstagram(url: string): Promise<InstagramImport> {
  return workspaceRequest<InstagramImport>("/posters/instagram", "POST", { url });
}
export function importedImageFile(data: string, index: number): File {
  const [header, encoded] = data.split(",");
  const mime = /^data:(image\/(?:jpeg|png|webp));base64$/.exec(header)?.[1];
  if (!mime || !encoded) throw new Error("Invalid imported image");
  const bytes = Uint8Array.from(atob(encoded), value => value.charCodeAt(0));
  return new File([bytes], `instagram-${index + 1}.${mime.split("/")[1]}`, { type: mime });
}
