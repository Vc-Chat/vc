//! Tauri shell of the vc desktop client. All the chat logic lives in the web
//! front end (`src/`), which talks XMPP over WebSocket itself; the Rust side
//! only opens the window.

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
