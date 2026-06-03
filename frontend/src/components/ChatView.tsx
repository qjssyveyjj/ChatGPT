import { useEffect, useRef } from "react";
import { useStore } from "../store";
import Composer from "./Composer";
import MessageItem from "./MessageItem";

export default function ChatView() {
  const { messages, error } = useStore();
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <main className="flex flex-1 flex-col bg-gray-100 dark:bg-gray-950">
      <header className="border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-6 py-3">
        <h1 className="text-base font-semibold text-gray-800 dark:text-gray-100">
          AI 对话问答
        </h1>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          {messages.length === 0 && (
            <div className="mt-20 text-center text-gray-400">
              <p className="text-lg">开始一段新的对话</p>
              <p className="mt-1 text-sm">
                可在左侧上传文档并开启「文档问答」做知识库检索
              </p>
            </div>
          )}
          {messages.map((m) => (
            <MessageItem key={m.id} message={m} />
          ))}
          {error && (
            <div className="rounded-lg bg-red-50 dark:bg-red-950 px-4 py-2 text-sm text-red-600">
              {error}
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      <Composer />
    </main>
  );
}
