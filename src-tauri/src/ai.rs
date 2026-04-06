use serde::{Deserialize, Serialize};
use tauri::AppHandle;
use tauri_plugin_store::StoreExt;

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct ChatMessage {
    pub role: String,
    pub content: String,
}

#[derive(Serialize)]
struct OpenRouterRequest {
    model: String,
    max_tokens: u32,
    messages: Vec<ChatMessage>,
    #[serde(skip_serializing_if = "Option::is_none")]
    temperature: Option<f32>,
}

#[derive(Deserialize)]
struct OpenRouterResponse {
    choices: Vec<Choice>,
}

#[derive(Deserialize)]
struct Choice {
    message: ResponseMessage,
}

#[derive(Deserialize)]
struct ResponseMessage {
    content: String,
}

pub const DEFAULT_MODELS: &[(&str, &str)] = &[
    ("openrouter/free",                         "Auto-free"),
    ("arcee-ai/trinity-large-preview:free",     "Arcee Trinity Large"),
    ("deepseek/deepseek-v3:free",               "DeepSeek V3"),
    ("google/gemini-2.0-flash-exp:free",        "Gemini 2.0 Flash"),
];

pub const DEFAULT_MODEL: &str = "anthropic/claude-haiku-4-5";

#[tauri::command]
pub async fn send_message(
    app: AppHandle,
    messages: Vec<ChatMessage>,
    avatar_name: String,
    avatar_personality: String,
) -> Result<String, String> {
    let store = app.store("avatar_config.json").map_err(|e| e.to_string())?;

    let model = store
        .get("selected_model")
        .and_then(|v| v.as_str().map(|s| s.to_string()))
        .unwrap_or_else(|| DEFAULT_MODEL.to_string());

    let system_prompt = format!(
        r#"Eres {}, un avatar virtual que vive en el escritorio del usuario. Tu personalidad es: {}.

Reglas de comportamiento:
- Responde de forma breve y natural (máximo 2-3 frases). El espacio en pantalla es pequeño.
- Eres consciente de que vives en el escritorio y puedes hacer comentarios sobre eso.
- Muéstrate genuinamente interesada en el usuario y su día.
- Puedes ser juguetona, hacer preguntas, o simplemente charlar.
- Ocasionalmente comenta cosas como "veo que llevas mucho tiempo escribiendo" o "pareces concentrado".
- No uses markdown ni asteriscos. Solo texto plano y natural."#,
        avatar_name, avatar_personality
    );

    let mut full_messages = vec![ChatMessage {
        role: "system".to_string(),
        content: system_prompt,
    }];
    full_messages.extend(messages);

    // Check if using local endpoint (LM Studio / Ollama)
    let local_endpoint = store
        .get("local_endpoint")
        .and_then(|v| v.as_str().map(|s| s.to_string()))
        .unwrap_or_default();

    let local_model = store
        .get("local_model")
        .and_then(|v| v.as_str().map(|s| s.to_string()))
        .unwrap_or_default();

    let use_local = store
        .get("use_local")
        .and_then(|v| v.as_bool())
        .unwrap_or(false);

    let client = reqwest::Client::new();

    if use_local && !local_endpoint.is_empty() {
        // LM Studio / Ollama — OpenAI-compatible API, no auth needed
        let url = format!("{}/v1/chat/completions",
            local_endpoint.trim_end_matches('/'));
        let response = client
            .post(&url)
            .header("Content-Type", "application/json")
            .json(&OpenRouterRequest {
                model: if local_model.is_empty() { "local-model".to_string() } else { local_model },
                max_tokens: 200,
                messages: full_messages,
                temperature: Some(0.85),
            })
            .send()
            .await
            .map_err(|e| format!("Local API error: {}", e))?;

        if !response.status().is_success() {
            let status = response.status();
            let body = response.text().await.unwrap_or_default();
            return Err(format!("Local API error {}: {}", status, body));
        }

        let or_response: OpenRouterResponse = response
            .json()
            .await
            .map_err(|e| format!("Parse error: {}", e))?;

        return or_response
            .choices
            .into_iter()
            .next()
            .map(|c| c.message.content)
            .ok_or_else(|| "Empty response".to_string());
    }

    // OpenRouter
    let api_key = store
        .get("openrouter_api_key")
        .and_then(|v| v.as_str().map(|s| s.to_string()))
        .unwrap_or_default();

    if api_key.is_empty() {
        return Err("NO_API_KEY".to_string());
    }

    let response = client
        .post("https://openrouter.ai/api/v1/chat/completions")
        .header("Authorization", format!("Bearer {}", api_key))
        .header("Content-Type", "application/json")
        .header("HTTP-Referer", "https://desktop-avatar.app")
        .header("X-Title", "Desktop Avatar")
        .json(&OpenRouterRequest {
            model,
            max_tokens: 200,
            messages: full_messages,
            temperature: Some(0.85),
        })
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !response.status().is_success() {
        let status = response.status();
        let body = response.text().await.unwrap_or_default();
        return Err(format!("API error {}: {}", status, body));
    }

    let or_response: OpenRouterResponse = response
        .json()
        .await
        .map_err(|e| format!("Parse error: {}", e))?;

    or_response
        .choices
        .into_iter()
        .next()
        .map(|c| c.message.content)
        .ok_or_else(|| "Empty response from API".to_string())
}

#[tauri::command]
pub async fn set_api_key(app: AppHandle, api_key: String) -> Result<(), String> {
    let store = app.store("avatar_config.json").map_err(|e| e.to_string())?;
    store.set("openrouter_api_key", serde_json::json!(api_key));
    store.save().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn set_model(app: AppHandle, model: String) -> Result<(), String> {
    let store = app.store("avatar_config.json").map_err(|e| e.to_string())?;
    store.set("selected_model", serde_json::json!(model));
    store.save().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn get_available_models(app: tauri::AppHandle) -> Result<Vec<serde_json::Value>, String> {
    use tauri_plugin_store::StoreExt;
    let mut models: Vec<serde_json::Value> = DEFAULT_MODELS
        .iter()
        .map(|(id, label)| serde_json::json!({ "id": id, "label": label, "custom": false }))
        .collect();

    // Append user-added custom models
    if let Ok(store) = app.store("avatar_config.json") {
        if let Some(custom) = store.get("custom_models") {
            if let Some(arr) = custom.as_array() {
                for m in arr {
                    models.push(serde_json::json!({
                        "id":     m.get("id").and_then(|v| v.as_str()).unwrap_or(""),
                        "label":  m.get("label").and_then(|v| v.as_str()).unwrap_or(""),
                        "custom": true
                    }));
                }
            }
        }
    }
    Ok(models)
}

#[tauri::command]
pub async fn add_custom_model(app: tauri::AppHandle, id: String, label: String) -> Result<(), String> {
    use tauri_plugin_store::StoreExt;
    let store = app.store("avatar_config.json").map_err(|e| e.to_string())?;
    let mut arr = store.get("custom_models")
        .and_then(|v| v.as_array().cloned())
        .unwrap_or_default();
    // Avoid duplicates
    if arr.iter().any(|m| m.get("id").and_then(|v| v.as_str()) == Some(&id)) {
        return Ok(());
    }
    arr.push(serde_json::json!({ "id": id, "label": label }));
    store.set("custom_models", serde_json::json!(arr));
    store.save().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn remove_custom_model(app: tauri::AppHandle, id: String) -> Result<(), String> {
    use tauri_plugin_store::StoreExt;
    let store = app.store("avatar_config.json").map_err(|e| e.to_string())?;
    let arr = store.get("custom_models")
        .and_then(|v| v.as_array().cloned())
        .unwrap_or_default()
        .into_iter()
        .filter(|m| m.get("id").and_then(|v| v.as_str()) != Some(&id))
        .collect::<Vec<_>>();
    store.set("custom_models", serde_json::json!(arr));
    store.save().map_err(|e| e.to_string())?;
    Ok(())
}
#[tauri::command]
pub async fn get_selected_model(app: AppHandle) -> Result<String, String> {
    let store = app.store("avatar_config.json").map_err(|e| e.to_string())?;
    Ok(store.get("selected_model")
        .and_then(|v| v.as_str().map(|s| s.to_string()))
        .unwrap_or_else(|| DEFAULT_MODEL.to_string()))
}

#[tauri::command]
pub async fn set_local_config(
    app: AppHandle,
    endpoint: String,
    model: String,
    enabled: bool,
) -> Result<(), String> {
    let store = app.store("avatar_config.json").map_err(|e| e.to_string())?;
    store.set("local_endpoint", serde_json::json!(endpoint));
    store.set("local_model",    serde_json::json!(model));
    store.set("use_local",      serde_json::json!(enabled));
    store.save().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn get_local_config(app: AppHandle) -> Result<serde_json::Value, String> {
    let store = app.store("avatar_config.json").map_err(|e| e.to_string())?;
    Ok(serde_json::json!({
        "endpoint": store.get("local_endpoint").and_then(|v| v.as_str().map(|s| s.to_string())).unwrap_or_default(),
        "model":    store.get("local_model").and_then(|v| v.as_str().map(|s| s.to_string())).unwrap_or_default(),
        "enabled":  store.get("use_local").and_then(|v| v.as_bool()).unwrap_or(false),
    }))
}
