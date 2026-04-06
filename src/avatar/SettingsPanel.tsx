import React, { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useAvatarStore } from "../store/avatarStore";
import { MACOS_VOICES } from "../hooks/useTts";
import "./SettingsPanel.css";

const SKIN_TONES = ["", "#FDDBB4", "#F4C08A", "#D4956A", "#A0694A", "#5C3A1E"];

const PERSONALITIES = [
  { id: "amigable y curiosa",    label: "Curiosa & amigable" },
  { id: "seria y eficiente",     label: "Seria & eficiente" },
  { id: "traviesa y divertida",  label: "Traviesa & divertida" },
  { id: "dulce y cariñosa",      label: "Dulce & cariñosa" },
  { id: "intelectual y reflexiva", label: "Intelectual" },
];

interface ModelOption { id: string; label: string; custom: boolean; }

const SettingsPanel: React.FC = () => {
  const { config, setConfig, toggleSettings } = useAvatarStore();
  const [name, setName]           = useState(config.name);
  const [saved, setSaved]         = useState(false);
  const [activeTab, setActiveTab] = useState<"avatar" | "ai">("avatar");

  // AI tab state
  const [models, setModels]             = useState<ModelOption[]>([]);
  const [selectedModel, setSelectedModel] = useState("openrouter/free");
  const [apiKey, setApiKey]             = useState("");
  const [apiKeySaved, setApiKeySaved]   = useState(false);

  // Add model form
  const [showAddForm, setShowAddForm]   = useState(false);
  const [newModelId, setNewModelId]     = useState("");
  const [newModelLabel, setNewModelLabel] = useState("");
  const [addError, setAddError]         = useState("");
  const [ttsVoice, setTtsVoice]         = useState((config as any).ttsVoice || "Monica");
  const [ttsEnabled, setTtsEnabled]     = useState((config as any).ttsEnabled !== false);
  const [useLocal, setUseLocal]         = useState(false);
  const [localEndpoint, setLocalEndpoint] = useState("");
  const [localModel, setLocalModel]     = useState("");
  const [localSaved, setLocalSaved]     = useState(false);

  const loadModels = async () => {
    try {
      const list = await invoke<ModelOption[]>("get_available_models");
      setModels(list);
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    loadModels();
    invoke<string>("get_selected_model").then(m => {
      if (m) setSelectedModel(m);
    }).catch(() => {});
    invoke<{endpoint: string; model: string; enabled: boolean}>("get_local_config").then(cfg => {
      setUseLocal(cfg.enabled);
      setLocalEndpoint(cfg.endpoint);
      setLocalModel(cfg.model);
    }).catch(() => {});
  }, []);

  const handleSaveAvatar = async () => {
    setConfig({ name });
    await invoke("save_avatar_config", { config: { ...config, name } });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const handleSaveApiKey = async () => {
    if (!apiKey.trim()) return;
    await invoke("set_api_key", { apiKey: apiKey.trim() });
    setApiKey("");
    setApiKeySaved(true);
    setTimeout(() => setApiKeySaved(false), 1500);
  };

  const handleSelectModel = async (id: string) => {
    setSelectedModel(id);
    await invoke("set_model", { model: id });
  };

  const handleAddModel = async () => {
    const id    = newModelId.trim();
    const label = newModelLabel.trim() || id.split("/").pop() || id;
    if (!id) { setAddError("El ID del modelo es obligatorio"); return; }
    if (!id.includes("/")) { setAddError("Formato: proveedor/nombre-modelo"); return; }
    await invoke("add_custom_model", { id, label });
    setNewModelId("");
    setNewModelLabel("");
    setAddError("");
    setShowAddForm(false);
    await loadModels();
  };

  const handleRemoveModel = async (id: string) => {
    await invoke("remove_custom_model", { id });
    if (selectedModel === id) {
      setSelectedModel("openrouter/free");
      await invoke("set_model", { model: "openrouter/free" });
    }
    await loadModels();
  };

  const handleSaveLocal = async () => {
    await invoke("set_local_config", {
      endpoint: localEndpoint.trim(),
      model: localModel.trim(),
      enabled: useLocal,
    });
    setLocalSaved(true);
    setTimeout(() => setLocalSaved(false), 1500);
  };

  return (
    <div className="settings-panel">
      <div className="settings-header">
        <span className="settings-title">Configuración</span>
        <button className="settings-close" onClick={toggleSettings}>✕</button>
      </div>

      <div className="settings-tabs">
        <button className={`settings-tab ${activeTab === "avatar" ? "active" : ""}`}
          onClick={() => setActiveTab("avatar")}>✨ Avatar</button>
        <button className={`settings-tab ${activeTab === "ai" ? "active" : ""}`}
          onClick={() => setActiveTab("ai")}>🤖 IA</button>
      </div>

      {/* ── TAB AVATAR ── */}
      {activeTab === "avatar" && (
        <div className="settings-body">
          <label className="settings-label">Nombre</label>
          <input className="settings-input" value={name}
            onChange={(e) => setName(e.target.value)} maxLength={20} placeholder="Nombre..."/>

          <label className="settings-label">Personalidad</label>
          <div className="personality-grid">
            {PERSONALITIES.map((p) => (
              <button key={p.id}
                className={`personality-chip ${config.personality === p.id ? "active" : ""}`}
                onClick={() => setConfig({ personality: p.id })}>{p.label}</button>
            ))}
          </div>

          <label className="settings-label">Color de cabello</label>
          <div className="color-row">
            {["#FFB6C1","#FFD700","#8B4513","#1A1A2E","#FF6B6B","#98FB98","#87CEEB","#DDA0DD"].map((c) => (
              <button key={c} className={`color-swatch ${config.hairColor === c ? "active" : ""}`}
                style={{ background: c }} onClick={() => setConfig({ hairColor: c })}/>
            ))}
            <input type="color" className="color-picker" value={config.hairColor}
              onChange={(e) => setConfig({ hairColor: e.target.value })}/>
          </div>

          <label className="settings-label">Color de ojos</label>
          <div className="color-row">
            {["#87CEEB","#228B22","#4169E1","#8B4513","#9400D3","#FF6347","#2F4F4F","#DAA520"].map((c) => (
              <button key={c} className={`color-swatch ${config.eyeColor === c ? "active" : ""}`}
                style={{ background: c }} onClick={() => setConfig({ eyeColor: c })}/>
            ))}
            <input type="color" className="color-picker" value={config.eyeColor}
              onChange={(e) => setConfig({ eyeColor: e.target.value })}/>
          </div>

          <label className="settings-label">Tono de piel</label>
          <div className="skin-tone-row">
            {[1,2,3,4,5].map((t) => (
              <button key={t} className={`skin-swatch ${config.skinTone === t ? "active" : ""}`}
                style={{ background: SKIN_TONES[t] }}
                onClick={() => setConfig({ skinTone: t as 1|2|3|4|5 })}/>
            ))}
          </div>

          <div className="coming-soon"><span>👗</span><span>Outfits — próximamente</span></div>
        </div>
      )}

      {/* ── TAB IA ── */}
      {activeTab === "ai" && (
        <div className="settings-body">
          <label className="settings-label">OpenRouter API Key</label>
          <div className="api-row">
            <input className="settings-input" type="password" value={apiKey}
              onChange={(e) => setApiKey(e.target.value)} placeholder="sk-or-v1-..."
              onKeyDown={(e) => e.key === "Enter" && handleSaveApiKey()}/>
            <button className={`api-save-btn ${apiKeySaved ? "saved" : ""}`} onClick={handleSaveApiKey}>
              {apiKeySaved ? "✓" : "Guardar"}
            </button>
          </div>
          <p className="settings-hint">
            Consigue tu key en{" "}
            <span className="settings-link" onClick={() => window.open("https://openrouter.ai/keys")}>
              openrouter.ai/keys
            </span>
          </p>

          <label className="settings-label" style={{ marginTop: 8 }}>Voz</label>
          <div className="tts-row">
            <select className="voice-select"
              value={ttsVoice}
              onChange={async (e) => {
                setTtsVoice(e.target.value);
                setConfig({ ...(config as any), ttsVoice: e.target.value });
                await invoke("save_avatar_config", { config: { ...config, ttsVoice: e.target.value } });
              }}>
              {MACOS_VOICES.map(v => <option key={v.id} value={v.id}>{v.label}</option>)}
            </select>
            <button
              className={"mute-btn " + (ttsEnabled ? "" : "muted")}
              title={ttsEnabled ? "Silenciar voz" : "Activar voz"}
              onClick={async () => {
                const next = !ttsEnabled;
                setTtsEnabled(next);
                setConfig({ ...(config as any), ttsEnabled: next });
                await invoke("save_avatar_config", { config: { ...config, ttsEnabled: next } });
                if (!next) await invoke("stop_speaking");
              }}>
              {ttsEnabled ? "🔊" : "🔇"}
            </button>
          </div>

          {/* Local LLM */}
          <div className="local-section">
            <div className="local-header">
              <label className="settings-label" style={{ margin: 0 }}>Local (LM Studio / Ollama)</label>
              <label className="toggle-local">
                <input type="checkbox" checked={useLocal}
                  onChange={(e) => setUseLocal(e.target.checked)}/>
                <span className={"toggle-pill" + (useLocal ? " on" : "")} />
              </label>
            </div>
            {useLocal && (
              <div className="local-fields">
                <input className="settings-input" value={localEndpoint}
                  onChange={(e) => setLocalEndpoint(e.target.value)}
                  placeholder="http://localhost:1234" />
                <input className="settings-input" value={localModel}
                  onChange={(e) => setLocalModel(e.target.value)}
                  placeholder="Nombre del modelo (ej: llama3)" />
                <p className="settings-hint">LM Studio: 1234 · Ollama: 11434</p>
                <button className={"api-save-btn" + (localSaved ? " saved" : "")}
                  onClick={handleSaveLocal} style={{ width: "100%", marginTop: 2 }}>
                  {localSaved ? "✓ Guardado" : "Guardar"}
                </button>
              </div>
            )}
          </div>

          <div className="model-section-header">
            <label className="settings-label" style={{ margin: 0 }}>Modelo OpenRouter</label>
            <button className="add-model-btn" onClick={() => setShowAddForm(!showAddForm)}>
              {showAddForm ? "✕ Cancelar" : "+ Añadir"}
            </button>
          </div>

          {/* Add model form */}
          {showAddForm && (
            <div className="add-model-form">
              <input className="settings-input" value={newModelId}
                onChange={(e) => { setNewModelId(e.target.value); setAddError(""); }}
                placeholder="proveedor/nombre-modelo:free" />
              <input className="settings-input" value={newModelLabel}
                onChange={(e) => setNewModelLabel(e.target.value)}
                placeholder="Nombre para mostrar (opcional)" />
              {addError && <p className="add-error">{addError}</p>}
              <button className="api-save-btn" onClick={handleAddModel}
                style={{ width: "100%", marginTop: 4 }}>
                Añadir modelo
              </button>
              <p className="settings-hint" style={{ marginTop: 4 }}>
                Busca IDs en{" "}
                <span className="settings-link" onClick={() => window.open("https://openrouter.ai/models?q=:free")}>
                  openrouter.ai/models
                </span>
              </p>
            </div>
          )}

          {/* Model list */}
          <div className="model-list">
            {models.map((m) => (
              <div key={m.id} className={`model-row ${selectedModel === m.id ? "active" : ""}`}>
                <button className="model-select" onClick={() => handleSelectModel(m.id)}>
                  <span className="model-label">{m.label}</span>
                  {m.custom && <span className="model-badge">custom</span>}
                </button>
                {m.custom && (
                  <button className="model-remove" onClick={() => handleRemoveModel(m.id)}
                    title="Eliminar">✕</button>
                )}
              </div>
            ))}
          </div>

        </div>
      )}

      {activeTab === "avatar" && (
        <button className={`settings-save-btn ${saved ? "saved" : ""}`} onClick={handleSaveAvatar}>
          {saved ? "✓ Guardado" : "Guardar cambios"}
        </button>
      )}
    </div>
  );
};

export default SettingsPanel;
