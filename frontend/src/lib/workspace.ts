export class WorkspaceRequestError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "WorkspaceRequestError";
  }
}

export async function workspaceRequest<Result>(path: string, method = "GET", body?: unknown): Promise<Result> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch { throw new Error("Server unavailable. Your changes were not saved. Please retry."); }
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith("/auth/")) {
      window.dispatchEvent(new Event("workspace-session-expired"));
    }
    const detail = await response.json().catch(() => ({})) as { error?: string };
    throw new WorkspaceRequestError(detail.error || `Request failed (${response.status}). Please retry.`, response.status);
  }
  return response.json() as Promise<Result>;
}
