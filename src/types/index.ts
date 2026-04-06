// Avatar configuration
export interface AvatarConfig {
  name: string;
  personality: string;
  hairColor: string;
  eyeColor: string;
  skinTone: 1 | 2 | 3 | 4 | 5;
  outfit: string;
  mood: AvatarMood;
}

// Avatar emotional states — drive sprite animation
export type AvatarMood =
  | "happy"
  | "idle"
  | "excited"
  | "sleepy"
  | "thinking"
  | "talking"
  | "surprised"
  | "typing_watch"
  | "wave";

// Chat message
export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: number;
}

// OS context from Rust
export interface OsContext {
  hour: number;
  minute: number;
  time_of_day: "morning" | "noon" | "afternoon" | "evening" | "night";
  greeting: string;
  day_name: string;
}

// Mouse event from Rust
export interface MouseMoveEvent {
  x: number;
  y: number;
  event_type: string;
}

// Avatar store state
export interface AvatarStore {
  config: AvatarConfig;
  mood: AvatarMood;
  messages: ChatMessage[];
  isTyping: boolean;
  isChatOpen: boolean;
  isSettingsOpen: boolean;
  apiKeySet: boolean;

  setMood: (mood: AvatarMood) => void;
  setConfig: (config: Partial<AvatarConfig>) => void;
  addMessage: (message: ChatMessage) => void;
  setTyping: (typing: boolean) => void;
  toggleChat: () => void;
  toggleSettings: () => void;
  setApiKeySet: (set: boolean) => void;
}
