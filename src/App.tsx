import React, { useEffect, useRef, useState, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useAvatarStore } from "./store/avatarStore";
import { useInputEvents } from "./hooks/useInputEvents";
import AvatarSprite from "./avatar/AvatarSprite";
import ChatBubble from "./chat/ChatBubble";
import SettingsPanel from "./avatar/SettingsPanel";
import { OsContext } from "./types";
import "./App.css";

const App: React.FC = () => {
  const {
    config, mood, isChatOpen, isSettingsOpen,
    toggleChat, toggleSettings, setMood, setConfig,
  } = useAvatarStore();

  const [mouseProximity, setMouseProximity] = useState(0);
  const [showGreeting, setShowGreeting] = useState(false);
  const [greetingText, setGreetingText] = useState("");
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelType, setPanelType] = useState("chat");
  const clickStartTime = useRef<number>(0);
  const didMoveRef = useRef(false);

  const openPanel = useCallback(async (type: string = "chat") => {
    setPanelType(type);
    if (panelOpen) {
      // Already open but switching type — re-expand with new size
      await invoke("expand_window", { panel: type }).catch(() => {});
      return;
    }
    setPanelOpen(true);
    await invoke("expand_window", { panel: type }).catch(() => {});
  }, [panelOpen]);

  const closePanel = useCallback(async () => {
    if (!panelOpen) return;
    setPanelOpen(false);
    await invoke("collapse_window").catch(() => {});
  }, [panelOpen]);

  // ── Load config & greeting ──
  useEffect(() => {
    (async () => {
      try {
        const savedConfig = await invoke<typeof config>("get_avatar_config");
        if (savedConfig && savedConfig.name) setConfig(savedConfig);
      } catch (e) {}
      try {
        const ctx = await invoke<OsContext>("get_context");
        const greetings = [
          `${ctx.greeting} ¡Qué bueno verte!`,
          `${ctx.greeting} ¿Cómo estás hoy?`,
          `${ctx.greeting} ¡Hoy es ${ctx.day_name}!`,
        ];
        setGreetingText(greetings[Math.floor(Math.random() * greetings.length)]);
        setShowGreeting(true);
        setMood("wave");
        setTimeout(() => { setShowGreeting(false); setMood("happy"); }, 3500);
      } catch (e) {}
    })();
  }, []);

  // ── Tray event ──
  useEffect(() => {
    const unlisten = listen("open-settings", async () => {
      if (!isSettingsOpen) { toggleSettings(); await openPanel("settings"); }
    });
    return () => { unlisten.then(fn => fn()); };
  }, [isSettingsOpen, toggleSettings, openPanel]);

  // ── Sync panelOpen with store ──
  useEffect(() => {
    if (!isChatOpen && !isSettingsOpen && panelOpen) closePanel();
  }, [isChatOpen, isSettingsOpen, panelOpen, closePanel]);

  // ── Input events ──
  useInputEvents({
    onMouseNear: useCallback((distance: number) => {
      setMouseProximity(Math.max(0, 1 - distance / 300));
    }, []),
  });

  // ── Contextual mood ──
  useEffect(() => {
    const checkContext = async () => {
      try {
        const ctx = await invoke<OsContext>("get_context");
        if ((ctx.hour >= 23 || ctx.hour < 5) && mood === "idle") setMood("sleepy");
        if (ctx.hour >= 8 && ctx.hour < 10 && mood === "idle") {
          setMood("excited");
          setTimeout(() => setMood("happy"), 2000);
        }
      } catch (e) {}
    };
    checkContext();
    const interval = setInterval(checkContext, 30 * 60 * 1000);
    return () => clearInterval(interval);
  }, [mood, setMood]);

  // ── Drag ──
  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button, .panel-area")) return;
    if (e.button !== 0) return;
    clickStartTime.current = Date.now();
    didMoveRef.current = false;
    invoke("start_drag").then(() => { didMoveRef.current = true; }).catch(() => {});
  };

  const handleAvatarClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button, .panel-area")) return;
    const duration = Date.now() - clickStartTime.current;
    if (didMoveRef.current || duration > 400) return;
    if (mood === "idle" || mood === "sleepy") {
      setMood("wave");
      setTimeout(() => setMood("happy"), 1200);
      return;
    }
    // Click on avatar toggles chat
    handleChatToggle();
  };

  const handleChatToggle = async () => {
    if (isSettingsOpen) { toggleSettings(); }
    if (!isChatOpen) {
      toggleChat();
      await openPanel("chat");
    } else {
      toggleChat();
      await closePanel();
    }
  };

  const handleSettingsToggle = async () => {
    if (isChatOpen) { toggleChat(); }
    if (!isSettingsOpen) {
      toggleSettings();
      await openPanel("settings");
    } else {
      toggleSettings();
      await closePanel();
    }
  };

  return (
    <div className={`app-root ${panelOpen ? "expanded" : ""}`}>

      {/* Avatar column — always on the right */}
      <div
        className="avatar-wrapper"
        onMouseDown={handleMouseDown}
        onClick={handleAvatarClick}
      >
        {showGreeting && !panelOpen && (
          <div className="greeting-bubble">{greetingText}</div>
        )}

        <AvatarSprite
          config={config}
          mood={mood}
          onMouseProximity={mouseProximity}
          isChatOpen={isChatOpen}
        />

        <div className="avatar-actions">
          <button
            className={`action-btn ${isChatOpen ? "active" : ""}`}
            onClick={(e) => { e.stopPropagation(); handleChatToggle(); }}
            title="Chat"
          >💬</button>
          <button
            className={`action-btn ${isSettingsOpen ? "active" : ""}`}
            onClick={(e) => { e.stopPropagation(); handleSettingsToggle(); }}
            title="Personalizar"
          >✨</button>
        </div>

        <div className={`mood-dot mood-dot-${mood}`} />
      </div>

      {/* Panel column — appears to the left when expanded */}
      {panelOpen && (
        <div className={`panel-area ${isChatOpen ? "chat-panel" : "settings-panel-area"}`}>
          {isChatOpen && <ChatBubble />}
          {isSettingsOpen && <SettingsPanel />}
        </div>
      )}

    </div>
  );
};

export default App;
