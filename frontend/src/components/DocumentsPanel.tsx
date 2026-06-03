import { useEffect, useRef, type ChangeEvent } from "react";
import { useStore } from "../store";

const STATUS_LABEL: Record<string, string> = {
  processing: "处理中",
  ready: "就绪",
  failed: "失败",
};

export default function DocumentsPanel() {
  const {
    documents,
    loadDocuments,
    uploadDoc,
    removeDoc,
    selectedDocIds,
    toggleDoc,
    useRag,
  } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void loadDocuments();
    // 有处理中的文档时轮询刷新状态
    const timer = setInterval(() => {
      if (useStore.getState().documents.some((d) => d.status === "processing")) {
        void loadDocuments();
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [loadDocuments]);

  const onPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) await uploadDoc(file);
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div className="border-t border-gray-200 dark:border-gray-700 p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-gray-400">
          知识库文档
        </span>
        <button
          onClick={() => fileRef.current?.click()}
          className="text-xs text-blue-500 hover:text-blue-600"
        >
          + 上传
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".pdf,.docx,.doc,.txt,.md,.markdown"
          className="hidden"
          onChange={onPick}
        />
      </div>

      {!useRag && (
        <p className="mb-2 text-[11px] text-gray-400">
          勾选下方"文档问答"后，选中的文档将用于检索。
        </p>
      )}

      <div className="space-y-1 max-h-48 overflow-y-auto">
        {documents.length === 0 && (
          <p className="text-xs text-gray-400">暂无文档</p>
        )}
        {documents.map((doc) => (
          <div
            key={doc.id}
            className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 group"
          >
            <input
              type="checkbox"
              disabled={doc.status !== "ready"}
              checked={selectedDocIds.includes(doc.id)}
              onChange={() => toggleDoc(doc.id)}
              className="accent-blue-600"
            />
            <div className="flex-1 min-w-0">
              <div className="truncate text-sm text-gray-700 dark:text-gray-200">
                {doc.filename}
              </div>
              <div
                className={`text-[11px] ${
                  doc.status === "failed"
                    ? "text-red-500"
                    : doc.status === "ready"
                      ? "text-green-600"
                      : "text-amber-500"
                }`}
                title={doc.error ?? undefined}
              >
                {STATUS_LABEL[doc.status]}
                {doc.status === "ready" ? ` · ${doc.chunk_count} 片段` : ""}
              </div>
            </div>
            <button
              onClick={() => removeDoc(doc.id)}
              className="text-xs text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100"
            >
              删除
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
