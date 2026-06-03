export interface Conversation {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface Citation {
  index: number;
  document_id: string;
  source: string;
  page: number | null;
  snippet: string;
}

export interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  citations?: Citation[] | null;
  created_at?: string;
  // 前端临时态：流式生成中
  streaming?: boolean;
}

export interface DocumentItem {
  id: string;
  filename: string;
  file_type: string;
  status: "processing" | "ready" | "failed";
  error?: string | null;
  chunk_count: number;
  created_at: string;
}

export type ChatStreamEvent =
  | { type: "citations"; data: Citation[] }
  | { type: "delta"; content: string }
  | { type: "done"; conversation_id: string; message_id: string; title: string }
  | { type: "error"; message: string };
