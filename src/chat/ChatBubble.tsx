import React, { useRef, useEffect, useState, KeyboardEvent } from "react";
import { useAvatarStore } from "../store/avatarStore";
import { useChat } from "../hooks/useChat";
import "./ChatBubble.css";

const ChatBubble: React.FC = () => {
  const { messages, isTyping, isChatOpen, config } = useAvatarStore();
  const { sendMessage, isLoading, error, saveApiKey } = useChat();
  const [input, setInput] = useState("");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [showApiForm, setShowApiForm] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, isTyping]);
  useEffect(() => { if (isChatOpen && inputRef.current) setTimeout(() => inputRef.current?.focus(), 100); }, [isChatOpen]);
  useEffect(() => { if (error === "no_api_key") setShowApiForm(true); }, [error]);

  const handleSend = () => { if (!input.trim()) return; sendMessage(input); setInput(""); };
  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };
  const handleSaveKey = async () => {
    if (!apiKeyInput.trim()) return;
    await saveApiKey(apiKeyInput.trim());
    setShowApiForm(false); setApiKeyInput("");
  };

  if (!isChatOpen) return null;

  return (
    <div className="chat-bubble">
      {/* Main cloud content */}
      <div className="chat-content">
        <div className="chat-header">
          <div className="chat-avatar-dot" />
          <span className="chat-name">{config.name}</span>
          <div className="chat-status-dot" />
        </div>

        <div className="chat-messages">
          {messages.length === 0 && (
            <div className="chat-welcome">
              <p>¡Hola! Soy {config.name} ✨</p>
              <p className="chat-welcome-sub">Escríbeme lo que quieras~</p>
            </div>
          )}
          {messages.map((msg) => (
            <div key={msg.id} className={`chat-message ${msg.role}`}>
              <div className="message-bubble">{msg.content}</div>
            </div>
          ))}
          {isTyping && (
            <div className="chat-message assistant">
              <div className="message-bubble typing-indicator"><span/><span/><span/></div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {showApiForm && (
          <div className="api-key-form">
            <p className="api-key-label">OpenRouter API Key:</p>
            <input type="password" className="api-key-input" value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)} placeholder="sk-or-..."
              onKeyDown={(e) => e.key === "Enter" && handleSaveKey()}/>
            <div className="api-key-actions">
              <button className="api-key-btn" onClick={handleSaveKey}>Guardar</button>
              <button className="api-key-btn secondary" onClick={() => setShowApiForm(false)}>Cancelar</button>
            </div>
          </div>
        )}

        {!showApiForm && (
          <div className="chat-input-row">
            <input ref={inputRef} className="chat-input" value={input}
              onChange={(e) => setInput(e.target.value)} onKeyDown={handleKeyDown}
              placeholder={`Habla con ${config.name}...`} disabled={isLoading} maxLength={500}/>
            <button className="chat-send-btn" onClick={handleSend} disabled={isLoading || !input.trim()}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <path d="M2 8L14 2L10 8L14 14L2 8Z"/>
              </svg>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatBubble;
