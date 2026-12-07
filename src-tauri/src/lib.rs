//! Tauri shell of the vc client (desktop and Android). All the chat logic
//! lives in the web front end (`src/`), which talks XMPP over WebSocket
//! itself; the Rust side opens the window and, through tauri-plugin-http,
//! makes the front end's calls to vc-api.

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
