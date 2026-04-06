// Prevents additional console window on Windows in release
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod input_listener;
mod ai;
mod os_context;
mod tts;

use tauri::{
    AppHandle, Emitter, Manager, Runtime,
    menu::{Menu, MenuItem},
    tray::{TrayIconBuilder, TrayIconEvent},
};
use tauri_plugin_store::StoreExt;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_store::Builder::new().build())
        .setup(|app| {
            setup_tray(app)?;
            setup_store(app)?;

            // Start global input listener in background thread
            let app_handle = app.handle().clone();
            input_listener::start(app_handle);

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            ai::send_message,
            ai::set_api_key,
            ai::set_model,
            ai::get_selected_model,
            ai::set_local_config,
            ai::get_local_config,
            ai::add_custom_model,
            tts::speak,
            tts::stop_speaking,
            tts::is_speaking,
            ai::remove_custom_model,
            ai::get_available_models,
            os_context::get_context,
            get_avatar_config,
            save_avatar_config,
            set_window_position,
            start_drag,
            expand_window,
            collapse_window,
        ])
        .run(tauri::generate_context!())
        .expect("error running desktop avatar");
}

fn setup_tray<R: Runtime>(app: &tauri::App<R>) -> tauri::Result<()> {
    let show = MenuItem::with_id(app, "show", "Mostrar avatar", true, None::<&str>)?;
    let hide = MenuItem::with_id(app, "hide", "Ocultar avatar", true, None::<&str>)?;
    let settings = MenuItem::with_id(app, "settings", "Configuración", true, None::<&str>)?;
    let separator = tauri::menu::PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, "quit", "Salir", true, None::<&str>)?;

    let menu = Menu::with_items(app, &[&show, &hide, &settings, &separator, &quit])?;

    TrayIconBuilder::new()
        .menu(&menu)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "show" => {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                }
            }
            "hide" => {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.hide();
                }
            }
            "settings" => {
                app.emit("open-settings", ()).unwrap_or_default();
            }
            "quit" => {
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click { .. } = event {
                let app = tray.app_handle();
                if let Some(window) = app.get_webview_window("main") {
                    if window.is_visible().unwrap_or(false) {
                        let _ = window.hide();
                    } else {
                        let _ = window.show();
                        let _ = window.set_focus();
                    }
                }
            }
        })
        .build(app)?;

    Ok(())
}

fn setup_store<R: Runtime>(app: &tauri::App<R>) -> tauri::Result<()> {
    let store = app.store("avatar_config.json")
        .map_err(|e| tauri::Error::Anyhow(e.into()))?;
    // Initialize defaults if first run
    if store.get("avatar").is_none() {
        store.set("avatar", serde_json::json!({
            "name": "Yuki",
            "personality": "amigable y curiosa",
            "hairColor": "#FFB6C1",
            "eyeColor": "#87CEEB",
            "skinTone": 2,
            "outfit": "default",
            "mood": "happy"
        }));
    }
    Ok(())
}

#[tauri::command]
async fn get_avatar_config(app: AppHandle) -> Result<serde_json::Value, String> {
    let store = app.store("avatar_config.json").map_err(|e| e.to_string())?;
    Ok(store.get("avatar").unwrap_or(serde_json::json!({})))
}

#[tauri::command]
async fn save_avatar_config(app: AppHandle, config: serde_json::Value) -> Result<(), String> {
    let store = app.store("avatar_config.json").map_err(|e| e.to_string())?;
    store.set("avatar", config);
    store.save().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
async fn set_window_position(app: AppHandle, x: f64, y: f64) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("main") {
        window
            .set_position(tauri::PhysicalPosition::new(x as i32, y as i32))
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
async fn start_drag(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("main") {
        window.start_dragging().map_err(|e| e.to_string())?;
    }
    Ok(())
}

// Window sizes
const W_AVATAR: u32 = 240;
const H_AVATAR: u32 = 440;
const W_CHAT:     u32 = 580;
const W_SETTINGS: u32 = 580;
const H_PANEL:    u32 = 620;

#[tauri::command]
async fn expand_window(app: AppHandle, panel: String) -> Result<(), String> {
    let w = if panel == "settings" { W_SETTINGS } else { W_CHAT };
    if let Some(window) = app.get_webview_window("main") {
        let pos = window.outer_position().map_err(|e| e.to_string())?;
        let h_diff = H_PANEL as i32 - H_AVATAR as i32;
        // Grow right and up — avatar stays bottom-left, panel appears to its right
        window.set_position(tauri::PhysicalPosition::new(pos.x, pos.y - h_diff))
              .map_err(|e| e.to_string())?;
        window.set_size(tauri::PhysicalSize::new(w, H_PANEL))
              .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
async fn collapse_window(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("main") {
        let pos = window.outer_position().map_err(|e| e.to_string())?;
        let h_diff = H_PANEL as i32 - H_AVATAR as i32;
        window.set_size(tauri::PhysicalSize::new(W_AVATAR, H_AVATAR))
              .map_err(|e| e.to_string())?;
        window.set_position(tauri::PhysicalPosition::new(pos.x, pos.y + h_diff))
              .map_err(|e| e.to_string())?;
    }
    Ok(())
}
