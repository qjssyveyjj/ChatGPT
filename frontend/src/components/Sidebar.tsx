import { useStore } from "../store";
import DocumentsPanel from "./DocumentsPanel";

export default function Sidebar() {
  const {
    conversations,
    activeId,
    selectConversation,
    newConversation,
    renameConversation,
    removeConversation,
  } = useStore();

  return (
    <aside className="flex w-72 flex-col border-r border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
      <div className="p-3">
        <button
          onClick={newConversation}
          className="w-full rounded-xl border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm font-medium hover:bg-gray-100 dark:hover:bg-gray-800"
        >
          + 新建对话
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2">
        {conversations.map((c) => (
          <div
            key={c.id}
            onClick={() => void selectConversation(c.id)}
            className={`group flex items-center gap-2 rounded-lg px-3 py-2 text-sm cursor-pointer ${
              activeId === c.id
                ? "bg-gray-200 dark:bg-gray-800"
                : "hover:bg-gray-100 dark:hover:bg-gray-800"
            }`}
          >
            <span className="flex-1 truncate text-gray-700 dark:text-gray-200">
              {c.title}
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                const title = prompt("重命名会话", c.title);
                if (title) void renameConversation(c.id, title);
              }}
              className="text-xs text-gray-400 opacity-0 group-hover:opacity-100 hover:text-gray-600"
            >
              改名
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (confirm("确定删除该会话？")) void removeConversation(c.id);
              }}
              className="text-xs text-gray-400 opacity-0 group-hover:opacity-100 hover:text-red-500"
            >
              删除
            </button>
          </div>
        ))}
        {conversations.length === 0 && (
          <p className="px-3 py-2 text-xs text-gray-400">还没有会话</p>
        )}
      </div>

      <DocumentsPanel />
    </aside>
  );
}
