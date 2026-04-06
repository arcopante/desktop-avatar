// Global input listener disabled — handled in frontend via window events.
// rdev requires Accessibility permissions on macOS and is unstable in dev mode.
// Re-enable for production builds once the app is signed and notarized.

use tauri::AppHandle;

pub fn start(_app: AppHandle) {
    // No-op: input events are captured in the React frontend
}
