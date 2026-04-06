import { invoke } from "@tauri-apps/api/core";
import { useAvatarStore } from "../store/avatarStore";

// Available macOS voices for Spanish
export const MACOS_VOICES = [
  { id: "Monica",   label: "Mónica (español España)" },
  { id: "Paulina",  label: "Paulina (español México)" },
  { id: "Jorge",    label: "Jorge (español España, masculino)" },
  { id: "Juan",     label: "Juan (español México, masculino)" },
];

export function useTts() {
  const { config } = useAvatarStore();

  const speak = async (text: string) => {
    // Respect mute setting
    if ((config as any).ttsEnabled === false) return;
    const voice = (config as any).ttsVoice || "Monica";
    try {
      await invoke("speak", { text, voice });
    } catch (e) {
      console.warn("TTS not available:", e);
    }
  };

  const stop = async () => {
    try {
      await invoke("stop_speaking");
    } catch (e) { /* ignore */ }
  };

  return { speak, stop };
}
