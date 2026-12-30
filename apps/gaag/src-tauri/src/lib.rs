//! Ga-Ag – Gamer-Agent. A Rust oldal csak a „kezet és szemet” adja:
//! képernyőkép (xcap), egér és billentyű (enigo), vészleállító gyorsbillentyű.
//! A döntést (mit nyomjon) a frontenden futó ügynök kéri le a Claude API-tól.

mod input;
mod screen;

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;

use serde::Serialize;
use tauri::{Emitter, Manager};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

/// Vészleállítás: Ctrl+Alt+End bármikor (a játék előtérben van).
pub static STOP: AtomicBool = AtomicBool::new(false);

/// Az utolsó képernyőkép és a valódi képernyő közti átváltás.
#[derive(Clone, Copy, Debug, Serialize, Default)]
pub struct Scale {
  pub origin_x: i32,
  pub origin_y: i32,
  /// valódi képpont / képernyőkép-képpont
  pub fx: f64,
  pub fy: f64,
  pub shot_w: u32,
  pub shot_h: u32,
}

#[derive(Default)]
pub struct AppState {
  pub scale: Mutex<Scale>,
}

#[derive(Serialize)]
pub struct Shot {
  /// base64 JPEG
  pub data: String,
  pub width: u32,
  pub height: u32,
}

#[tauri::command]
fn kepernyo(state: tauri::State<'_, AppState>, max_edge: u32) -> Result<Shot, String> {
  let (shot, scale) = screen::capture(max_edge, None, *state.scale.lock().unwrap())?;
  *state.scale.lock().unwrap() = scale;
  Ok(shot)
}

/// zoom: a képernyőkép koordinátáiban megadott terület nagy felbontásban.
#[tauri::command]
fn nagyitas(state: tauri::State<'_, AppState>, region: [f64; 4], max_edge: u32) -> Result<Shot, String> {
  let sc = *state.scale.lock().unwrap();
  let (shot, _) = screen::capture(max_edge, Some(region), sc)?;
  Ok(shot)
}

#[tauri::command]
fn muvelet(state: tauri::State<'_, AppState>, name: String, input: serde_json::Value) -> Result<String, String> {
  if STOP.load(Ordering::SeqCst) {
    return Err("Leállítva (Ctrl+Alt+End).".into());
  }
  let sc = *state.scale.lock().unwrap();
  input::run(&name, &input, sc)
}

#[tauri::command]
fn leallitva() -> bool {
  STOP.load(Ordering::SeqCst)
}

#[tauri::command]
fn leallitas(ki: bool) {
  STOP.store(ki, Ordering::SeqCst);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let stop_key = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::End);
  tauri::Builder::default()
    .manage(AppState::default())
    .plugin(
      tauri_plugin_global_shortcut::Builder::new()
        .with_handler(move |app, sc, ev| {
          if sc == &stop_key && ev.state() == ShortcutState::Pressed {
            STOP.store(true, Ordering::SeqCst);
            let _ = app.emit("gaag-stop", ());
            if let Some(w) = app.get_webview_window("main") {
              let _ = w.unminimize();
              let _ = w.set_focus();
            }
          }
        })
        .build(),
    )
    .setup(move |app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      if let Err(e) = app.global_shortcut().register(stop_key) {
        log::warn!("Ctrl+Alt+End nem regisztrálható: {e}");
      }
      Ok(())
    })
    .invoke_handler(tauri::generate_handler![kepernyo, nagyitas, muvelet, leallitva, leallitas])
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
