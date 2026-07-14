import { create } from "zustand";

export interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
}

interface AIAssistantState {
  messages: AssistantMessage[];
  isStreaming: boolean;
  addMessage: (message: AssistantMessage) => void;
  appendToLastMessage: (delta: string) => void;
  setStreaming: (value: boolean) => void;
  clear: () => void;
}

export const useAIAssistantStore = create<AIAssistantState>((set) => ({
  messages: [],
  isStreaming: false,
  addMessage: (message) => set((s) => ({ messages: [...s.messages, message] })),
  appendToLastMessage: (delta) =>
    set((s) => {
      if (s.messages.length === 0) return s;
      const messages = [...s.messages];
      const last = messages[messages.length - 1];
      messages[messages.length - 1] = { ...last, content: last.content + delta };
      return { messages };
    }),
  setStreaming: (value) => set({ isStreaming: value }),
  clear: () => set({ messages: [] }),
}));
