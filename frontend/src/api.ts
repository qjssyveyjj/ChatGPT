import type {
  ChatStreamEvent,
  Conversation,
  DocumentItem,
  Message,
} from "./types";

const BASE = "/api";

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`${res.status} ${text}`);
  }
  return res.json() as Promise<T>;
}

// ---------- Conversations ----------
export const listConversations = () =>
  fetch(`${BASE}/conversations`).then((r) => json<Conversation[]>(r));

export const createConversation = (title = "新会话") =>
  fetch(`${BASE}/conversations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title }),
  }).then((r) => json<Conversation>(r));

export const renameConversation = (id: string, title: string) =>
  fetch(`${BASE}/conversations/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title }),
  }).then((r) => json<Conversation>(r));

export const deleteConversation = (id: string) =>
  fetch(`${BASE}/conversations/${id}`, { method: "DELETE" }).then((r) =>
    json<{ ok: boolean }>(r),
  );

export const getMessages = (id: string) =>
  fetch(`${BASE}/conversations/${id}/messages`).then((r) => json<Message[]>(r));

// ---------- Documents ----------
export const listDocuments = () =>
  fetch(`${BASE}/documents`).then((r) => json<DocumentItem[]>(r));

export const uploadDocument = (file: File) => {
  const form = new FormData();
  form.append("file", file);
  return fetch(`${BASE}/documents`, { method: "POST", body: form }).then((r) =>
    json<DocumentItem>(r),
  );
};

export const deleteDocument = (id: string) =>
  fetch(`${BASE}/documents/${id}`, { method: "DELETE" }).then((r) =>
    json<{ ok: boolean }>(r),
  );

// ---------- Chat (SSE over fetch) ----------
export interface ChatPayload {
  conversation_id?: string | null;
  message: string;
  use_rag: boolean;
  document_ids?: string[] | null;
  temperature?: number;
}

export async function streamChat(
  payload: ChatPayload,
  signal: AbortSignal,
  onEvent: (evt: ChatStreamEvent) => void,
): Promise<void> {
  const res = await fetch(`${BASE}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok || !res.body) {
    const text = await res.text().catch(() => "");
    throw new Error(`聊天请求失败: ${res.status} ${text}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const parts = buffer.split("\n\n");
    buffer = parts.pop() ?? ""; // 保留可能不完整的最后一段

    for (const part of parts) {
      const line = part.trim();
      if (!line.startsWith("data:")) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr) continue;
      try {
        onEvent(JSON.parse(jsonStr) as ChatStreamEvent);
      } catch {
        // 忽略无法解析的片段
      }
    }
  }
}
