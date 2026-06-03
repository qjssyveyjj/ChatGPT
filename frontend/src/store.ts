import { create } from "zustand";
import * as api from "./api";
import type { Citation, Conversation, DocumentItem, Message } from "./types";

interface ChatState {
  conversations: Conversation[];
  activeId: string | null;
  messages: Message[];
  documents: DocumentItem[];

  useRag: boolean;
  selectedDocIds: string[];
  isStreaming: boolean;
  error: string | null;

  abortController: AbortController | null;

  loadConversations: () => Promise<void>;
  loadDocuments: () => Promise<void>;
  selectConversation: (id: string | null) => Promise<void>;
  newConversation: () => void;
  renameConversation: (id: string, title: string) => Promise<void>;
  removeConversation: (id: string) => Promise<void>;

  toggleRag: (v: boolean) => void;
  toggleDoc: (id: string) => void;
  uploadDoc: (file: File) => Promise<void>;
  removeDoc: (id: string) => Promise<void>;

  send: (text: string) => Promise<void>;
  stop: () => void;
}

export const useStore = create<ChatState>((set, get) => ({
  conversations: [],
  activeId: null,
  messages: [],
  documents: [],
  useRag: false,
  selectedDocIds: [],
  isStreaming: false,
  error: null,
  abortController: null,

  loadConversations: async () => {
    const conversations = await api.listConversations();
    set({ conversations });
  },

  loadDocuments: async () => {
    const documents = await api.listDocuments();
    set({ documents });
  },

  selectConversation: async (id) => {
    if (id === null) {
      set({ activeId: null, messages: [] });
      return;
    }
    set({ activeId: id });
    const messages = await api.getMessages(id);
    set({ messages });
  },

  newConversation: () => {
    set({ activeId: null, messages: [], error: null });
  },

  renameConversation: async (id, title) => {
    await api.renameConversation(id, title);
    await get().loadConversations();
  },

  removeConversation: async (id) => {
    await api.deleteConversation(id);
    if (get().activeId === id) set({ activeId: null, messages: [] });
    await get().loadConversations();
  },

  toggleRag: (v) => set({ useRag: v }),

  toggleDoc: (id) =>
    set((s) => ({
      selectedDocIds: s.selectedDocIds.includes(id)
        ? s.selectedDocIds.filter((d) => d !== id)
        : [...s.selectedDocIds, id],
    })),

  uploadDoc: async (file) => {
    await api.uploadDocument(file);
    await get().loadDocuments();
  },

  removeDoc: async (id) => {
    await api.deleteDocument(id);
    set((s) => ({ selectedDocIds: s.selectedDocIds.filter((d) => d !== id) }));
    await get().loadDocuments();
  },

  send: async (text) => {
    const trimmed = text.trim();
    if (!trimmed || get().isStreaming) return;

    const { useRag, selectedDocIds, activeId } = get();
    const userMsg: Message = {
      id: `tmp-user-${Date.now()}`,
      role: "user",
      content: trimmed,
    };
    const assistantMsg: Message = {
      id: `tmp-assistant-${Date.now()}`,
      role: "assistant",
      content: "",
      streaming: true,
    };
    set((s) => ({
      messages: [...s.messages, userMsg, assistantMsg],
      isStreaming: true,
      error: null,
    }));

    const controller = new AbortController();
    set({ abortController: controller });

    let citations: Citation[] | null = null;
    const updateAssistant = (patch: Partial<Message>) =>
      set((s) => ({
        messages: s.messages.map((m) =>
          m.id === assistantMsg.id ? { ...m, ...patch } : m,
        ),
      }));

    try {
      await api.streamChat(
        {
          conversation_id: activeId,
          message: trimmed,
          use_rag: useRag,
          document_ids: useRag && selectedDocIds.length ? selectedDocIds : null,
        },
        controller.signal,
        (evt) => {
          if (evt.type === "citations") {
            citations = evt.data;
            updateAssistant({ citations });
          } else if (evt.type === "delta") {
            updateAssistant({
              content:
                (get().messages.find((m) => m.id === assistantMsg.id)?.content ??
                  "") + evt.content,
            });
          } else if (evt.type === "done") {
            updateAssistant({ streaming: false });
            set({ activeId: evt.conversation_id });
            get().loadConversations();
          } else if (evt.type === "error") {
            updateAssistant({
              streaming: false,
              content:
                (get().messages.find((m) => m.id === assistantMsg.id)?.content ??
                  "") + `\n\n[错误] ${evt.message}`,
            });
            set({ error: evt.message });
          }
        },
      );
    } catch (e) {
      if ((e as Error).name !== "AbortError") {
        updateAssistant({ streaming: false });
        set({ error: (e as Error).message });
      } else {
        updateAssistant({ streaming: false });
      }
    } finally {
      set({ isStreaming: false, abortController: null });
    }
  },

  stop: () => {
    get().abortController?.abort();
    set({ isStreaming: false });
  },
}));
