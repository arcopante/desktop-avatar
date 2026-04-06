import { create } from "zustand";
import { AvatarStore, AvatarConfig, AvatarMood, ChatMessage } from "../types";

const defaultConfig: AvatarConfig = {
  name: "Yuki",
  personality: "amigable, curiosa y un poco traviesa",
  hairColor: "#FFB6C1",
  eyeColor: "#87CEEB",
  skinTone: 2,
  outfit: "default",
  mood: "happy",
};

export const useAvatarStore = create<AvatarStore>((set) => ({
  config: defaultConfig,
  mood: "happy",
  messages: [],
  isTyping: false,
  isChatOpen: false,
  isSettingsOpen: false,
  apiKeySet: false,

  setMood: (mood: AvatarMood) => set({ mood }),

  setConfig: (partial: Partial<AvatarConfig>) =>
    set((state) => ({ config: { ...state.config, ...partial } })),

  addMessage: (message: ChatMessage) =>
    set((state) => ({
      messages: [...state.messages.slice(-50), message], // Keep last 50 messages
    })),

  setTyping: (isTyping: boolean) => set({ isTyping }),

  toggleChat: () => set((state) => ({ isChatOpen: !state.isChatOpen })),

  toggleSettings: () =>
    set((state) => ({ isSettingsOpen: !state.isSettingsOpen })),

  setApiKeySet: (apiKeySet: boolean) => set({ apiKeySet }),
}));
