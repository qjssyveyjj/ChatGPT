import { useState, type KeyboardEvent } from "react";
import { useStore } from "../store";

export default function Composer() {
  const [text, setText] = useState("");
  const { send, stop, isStreaming, useRag, toggleRag } = useStore();

  const handleSend = () => {
    if (!text.trim() || isStreaming) return;
    const value = text;
    setText("");
    void send(value);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4">
      <div className="mx-auto max-w-3xl">
        <div className="mb-2 flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-300 cursor-pointer">
            <input
              type="checkbox"
              checked={useRag}
              onChange={(e) => toggleRag(e.target.checked)}
              className="accent-blue-600"
            />
            文档问答 (RAG)
          </label>
        </div>
        <div className="flex items-end gap-2 rounded-2xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 p-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
            placeholder="输入消息，Enter 发送，Shift+Enter 换行"
            className="flex-1 resize-none bg-transparent px-2 py-1.5 outline-none text-gray-900 dark:text-gray-100 max-h-40"
          />
          {isStreaming ? (
            <button
              onClick={stop}
              className="rounded-xl bg-gray-200 dark:bg-gray-700 px-4 py-2 text-sm font-medium hover:bg-gray-300 dark:hover:bg-gray-600"
            >
              停止
            </button>
          ) : (
            <button
              onClick={handleSend}
              disabled={!text.trim()}
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-40"
            >
              发送
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
