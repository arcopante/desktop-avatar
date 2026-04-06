import { useState, useCallback, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useAvatarStore } from "../store/avatarStore";
import { ChatMessage } from "../types";

export function useChat() {
  const { config, messages, addMessage, setTyping, setMood } =
    useAvatarStore();
  // Keep config ref so speak always uses latest voice settings
  const configRef = useRef(config);
  configRef.current = config;
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = useCallback(
    async (userText: string) => {
      if (!userText.trim() || isLoading) return;

      setError(null);

      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content: userText.trim(),
        timestamp: Date.now(),
      };
      addMessage(userMsg);

      setIsLoading(true);
      setTyping(true);
      setMood("thinking");

      try {
        // Build message history for Claude (last 10 exchanges)
        const history = [...messages, userMsg]
          .slice(-20)
          .map((m) => ({ role: m.role, content: m.content }));

        const response = await invoke<string>("send_message", {
          messages: history,
          avatarName: config.name,
          avatarPersonality: config.personality,
        });

        const assistantMsg: ChatMessage = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: response,
          timestamp: Date.now(),
        };
        addMessage(assistantMsg);
        setMood("talking");
        // Invoke speak directly — avoids stale closure issues with useTts hook
        const cfg = configRef.current as any;
        if (cfg.ttsEnabled !== false) {
          const voice = cfg.ttsVoice || "Monica";
          invoke("speak", { text: response, voice }).catch(console.warn);
        }
        setTimeout(() => setMood("happy"), 2000);
      } catch (err) {
        const errStr = String(err);
        if (errStr === "NO_API_KEY") {
          setError("no_api_key");
        } else {
          setError("Ha ocurrido un error. Inténtalo de nuevo.");
        }
        setMood("happy");
      } finally {
        setIsLoading(false);
        setTyping(false);
      }
    },
    [config, messages, addMessage, setTyping, setMood, isLoading]
  );

  const saveApiKey = useCallback(async (key: string) => {
    await invoke("set_api_key", { apiKey: key });
    useAvatarStore.getState().setApiKeySet(true);
  }, []);

  return { sendMessage, isLoading, error, saveApiKey };
}
