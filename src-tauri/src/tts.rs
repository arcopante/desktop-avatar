use std::process::Command;
use std::sync::Mutex;

#[derive(Default)]
struct TtsState {
    queue: Vec<(String, String)>,  // (text, voice)
    busy: bool,
}

static STATE: Mutex<TtsState> = Mutex::new(TtsState { queue: Vec::new(), busy: false });

#[tauri::command]
pub async fn speak(text: String, voice: Option<String>) -> Result<(), String> {
    if text.trim().is_empty() { return Ok(()); }
    let v = voice.unwrap_or_else(|| "Monica".to_string());
    let clean = clean_text(&text);

    let should_start = {
        let mut s = STATE.lock().unwrap();
        // Replace queue with just this message (discard older pending)
        s.queue.clear();
        s.queue.push((clean, v));
        !s.busy
    };

    if should_start {
        process_queue();
    }
    Ok(())
}

fn process_queue() {
    let item = {
        let mut s = STATE.lock().unwrap();
        if s.queue.is_empty() {
            s.busy = false;
            return;
        }
        s.busy = true;
        s.queue.remove(0)
    };

    let (text, voice) = item;

    std::thread::spawn(move || {

        #[cfg(target_os = "macos")]
        {
            use std::time::{SystemTime, UNIX_EPOCH};
            // Write to AIFF file first, then play with afplay
            // This guarantees the full audio is rendered before playback starts
            let ts = SystemTime::now().duration_since(UNIX_EPOCH)
                .map(|d| d.as_millis()).unwrap_or(0);
            let tmp = format!("/tmp/avatar_tts_{}.aiff", ts);

            // Synthesize to file
            let synth = Command::new("say")
                .arg("-v").arg(&voice)
                .arg("-r").arg("160")
                .arg("-o").arg(&tmp)
                .arg("--")
                .arg(&text)
                .status();

            match synth {
                Err(_e) => { return; }
                Ok(s) if !s.success() => { return; }
                _ => {}
            }

            // Play the file — afplay waits until fully played
            let play = Command::new("afplay")
                .arg(&tmp)
                .status();

            let _ = play;
            let _ = std::fs::remove_file(&tmp);
        }

        #[cfg(target_os = "windows")]
        {
            let v_arg = format!("$s.SelectVoice('{}'); ", voice);
            let script = format!(
                "Add-Type -AssemblyName System.Speech; \
                 $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; \
                 {}$s.Rate = 1; $s.Speak('{}'); $s.Dispose()",
                v_arg,
                text.replace('\'', "\\'")
            );
            let _ = Command::new("powershell")
                .args(["-NoProfile", "-WindowStyle", "Hidden", "-Command", &script])
                .status();
        }

        #[cfg(target_os = "linux")]
        {
            let bin = if Command::new("which").arg("espeak-ng")
                .output().map(|o| o.status.success()).unwrap_or(false)
                { "espeak-ng" } else { "espeak" };
            let _ = Command::new(bin)
                .arg("-v").arg(&voice)
                .arg("-s").arg("150")
                .arg(&text)
                .status();
        }

        // Process next in queue
        process_queue();
    });
}

#[tauri::command]
pub async fn stop_speaking() -> Result<(), String> {
    {
        let mut s = STATE.lock().unwrap();
        s.queue.clear();
        s.busy = false;
    }
    #[cfg(target_os = "macos")]
    {
        let _ = Command::new("pkill").args(["-x", "afplay"]).output();
        let _ = Command::new("pkill").args(["-x", "say"]).output();
    }
    #[cfg(target_os = "linux")]
    { let _ = Command::new("pkill").arg("espeak-ng").output(); }
    Ok(())
}

#[tauri::command]
pub async fn is_speaking() -> bool {
    STATE.lock().map(|s| s.busy).unwrap_or(false)
}

fn clean_text(text: &str) -> String {
    let mut out = text.to_string();
    out = out.replace("**", "").replace('*', "").replace("__", "")
             .replace('`', "").replace('#', "").replace('>', "");
    out = out.replace("...", ", ");
    let mut result = String::new();
    for word in out.split_whitespace() {
        if word.starts_with("http://") || word.starts_with("https://") {
            result.push_str("enlace ");
        } else {
            result.push_str(word);
            result.push(' ');
        }
    }
    result.trim().to_string()
}
