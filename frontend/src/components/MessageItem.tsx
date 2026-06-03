import { useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import type { Message } from "../types";

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
    >
      {copied ? "已复制" : "复制"}
    </button>
  );
}

export default function MessageItem({ message }: { message: Message }) {
  const isUser = message.role === "user";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-3 ${
          isUser
            ? "bg-blue-600 text-white"
            : "bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700"
        }`}
      >
        {isUser ? (
          <div className="whitespace-pre-wrap break-words">{message.content}</div>
        ) : (
          <>
            <div
              className={`markdown-body text-gray-900 dark:text-gray-100 ${
                message.streaming && !message.content ? "blink-cursor" : ""
              }`}
            >
              <Markdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeHighlight]}
              >
                {message.content || ""}
              </Markdown>
            </div>

            {message.citations && message.citations.length > 0 && (
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer text-gray-500 dark:text-gray-400">
                  引用来源 ({message.citations.length})
                </summary>
                <div className="mt-2 space-y-2">
                  {message.citations.map((c) => (
                    <div
                      key={c.index}
                      className="rounded-md bg-gray-50 dark:bg-gray-900 p-2 border border-gray-200 dark:border-gray-700"
                    >
                      <div className="font-medium text-gray-700 dark:text-gray-300">
                        [{c.index}] {c.source}
                        {c.page ? ` · 第${c.page}页` : ""}
                      </div>
                      <div className="text-gray-500 dark:text-gray-400 mt-1 line-clamp-3">
                        {c.snippet}
                      </div>
                    </div>
                  ))}
                </div>
              </details>
            )}

            {!message.streaming && message.content && (
              <div className="mt-2">
                <CopyButton text={message.content} />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
