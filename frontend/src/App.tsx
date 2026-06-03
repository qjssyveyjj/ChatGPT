import { useEffect } from "react";
import ChatView from "./components/ChatView";
import Sidebar from "./components/Sidebar";
import { useStore } from "./store";

export default function App() {
  const loadConversations = useStore((s) => s.loadConversations);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  return (
    <div className="flex h-full w-full text-gray-900 dark:text-gray-100">
      <Sidebar />
      <ChatView />
    </div>
  );
}
