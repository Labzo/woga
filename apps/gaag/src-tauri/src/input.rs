//! A computer toolset tagjainak (left_click, type, key, scroll …) végrehajtása enigóval.
//! A koordináták a legutóbbi képernyőkép képpontjaiban érkeznek, itt váltjuk át valódira.

use std::sync::atomic::Ordering;
use std::thread::sleep;
use std::time::{Duration, Instant};

use enigo::{Axis, Button, Coordinate, Direction, Enigo, Key, Keyboard, Mouse, Settings};
use serde_json::Value;

use crate::{Scale, STOP};

fn enigo() -> Result<Enigo, String> {
  Enigo::new(&Settings::default()).map_err(|e| format!("Bemenet nem érhető el: {e}"))
}

fn e<T, E: std::fmt::Display>(r: Result<T, E>) -> Result<T, String> {
  r.map_err(|x| x.to_string())
}

fn point(v: &Value, sc: Scale) -> Option<(i32, i32)> {
  let a = v.as_array()?;
  let x = a.first()?.as_f64()?;
  let y = a.get(1)?.as_f64()?;
  let fx = if sc.fx > 0.0 { sc.fx } else { 1.0 };
  let fy = if sc.fy > 0.0 { sc.fy } else { 1.0 };
  Some((sc.origin_x + (x * fx).round() as i32, sc.origin_y + (y * fy).round() as i32))
}

/// xdotool-szerű kulcsnév → enigo kulcs
pub fn key_of(name: &str) -> Option<Key> {
  let n = name.trim();
  let l = n.to_ascii_lowercase();
  let k = match l.as_str() {
    "return" | "enter" | "kp_enter" => Key::Return,
    "escape" | "esc" => Key::Escape,
    "tab" => Key::Tab,
    "space" | " " => Key::Space,
    "backspace" => Key::Backspace,
    "delete" | "del" => Key::Delete,
    "up" => Key::UpArrow,
    "down" => Key::DownArrow,
    "left" => Key::LeftArrow,
    "right" => Key::RightArrow,
    "home" => Key::Home,
    "end" => Key::End,
    "page_up" | "pageup" | "prior" => Key::PageUp,
    "page_down" | "pagedown" | "next" => Key::PageDown,
    "ctrl" | "control" | "control_l" | "control_r" => Key::Control,
    "alt" | "alt_l" | "alt_r" => Key::Alt,
    "shift" | "shift_l" | "shift_r" => Key::Shift,
    "super" | "super_l" | "meta" | "win" | "cmd" => Key::Meta,
    "capslock" | "caps_lock" => Key::CapsLock,
    "f1" => Key::F1, "f2" => Key::F2, "f3" => Key::F3, "f4" => Key::F4,
    "f5" => Key::F5, "f6" => Key::F6, "f7" => Key::F7, "f8" => Key::F8,
    "f9" => Key::F9, "f10" => Key::F10, "f11" => Key::F11, "f12" => Key::F12,
    "minus" => Key::Unicode('-'),
    "plus" => Key::Unicode('+'),
    "equal" => Key::Unicode('='),
    "comma" => Key::Unicode(','),
    "period" => Key::Unicode('.'),
    "slash" => Key::Unicode('/'),
    _ => {
      let mut ch = n.chars();
      let c = ch.next()?;
      if ch.next().is_some() {
        return None;
      }
      Key::Unicode(c.to_ascii_lowercase())
    }
  };
  Some(k)
}

/// „ctrl+shift+s” → kulcsok sorban
pub fn combo(text: &str) -> Result<Vec<Key>, String> {
  if text.trim() == "+" {
    return Ok(vec![Key::Unicode('+')]);
  }
  text.split('+').map(|p| key_of(p).ok_or_else(|| format!("Ismeretlen billentyű: {p}"))).collect()
}

fn press_combo(en: &mut Enigo, keys: &[Key]) -> Result<(), String> {
  let (mods, last) = keys.split_at(keys.len().saturating_sub(1));
  for k in mods {
    e(en.key(*k, Direction::Press))?;
  }
  for k in last {
    e(en.key(*k, Direction::Click))?;
  }
  for k in mods.iter().rev() {
    e(en.key(*k, Direction::Release))?;
  }
  Ok(())
}

fn with_mods<F: FnOnce(&mut Enigo) -> Result<(), String>>(en: &mut Enigo, input: &Value, f: F) -> Result<(), String> {
  let mods = match input.get("text").and_then(Value::as_str) {
    Some(t) if !t.is_empty() => combo(t)?,
    _ => vec![],
  };
  for k in &mods {
    e(en.key(*k, Direction::Press))?;
  }
  let r = f(en);
  for k in mods.iter().rev() {
    let _ = en.key(*k, Direction::Release);
  }
  r
}

/// Megszakítható várakozás (Ctrl+Alt+End)
fn wait(secs: f64) -> Result<(), String> {
  let until = Instant::now() + Duration::from_secs_f64(secs.clamp(0.0, 300.0));
  while Instant::now() < until {
    if STOP.load(Ordering::SeqCst) {
      return Err("Leállítva (Ctrl+Alt+End).".into());
    }
    sleep(Duration::from_millis(50));
  }
  Ok(())
}

fn move_to(en: &mut Enigo, input: &Value, key: &str, sc: Scale) -> Result<(), String> {
  if let Some(p) = input.get(key).and_then(|v| point(v, sc)) {
    e(en.move_mouse(p.0, p.1, Coordinate::Abs))?;
    sleep(Duration::from_millis(30));
  }
  Ok(())
}

pub fn run(name: &str, input: &Value, sc: Scale) -> Result<String, String> {
  let mut en = enigo()?;
  match name {
    "left_click" | "right_click" | "middle_click" | "double_click" | "triple_click" => {
      move_to(&mut en, input, "coordinate", sc)?;
      let (btn, n) = match name {
        "right_click" => (Button::Right, 1),
        "middle_click" => (Button::Middle, 1),
        "double_click" => (Button::Left, 2),
        "triple_click" => (Button::Left, 3),
        _ => (Button::Left, 1),
      };
      with_mods(&mut en, input, |en| {
        for _ in 0..n {
          e(en.button(btn, Direction::Click))?;
          sleep(Duration::from_millis(60));
        }
        Ok(())
      })?;
    }
    "mouse_move" => move_to(&mut en, input, "coordinate", sc)?,
    "left_click_drag" => {
      move_to(&mut en, input, "start_coordinate", sc)?;
      with_mods(&mut en, input, |en| {
        e(en.button(Button::Left, Direction::Press))?;
        sleep(Duration::from_millis(80));
        let r = move_to(en, input, "coordinate", sc);
        sleep(Duration::from_millis(80));
        e(en.button(Button::Left, Direction::Release))?;
        r
      })?;
    }
    "left_mouse_down" => e(en.button(Button::Left, Direction::Press))?,
    "left_mouse_up" => e(en.button(Button::Left, Direction::Release))?,
    "scroll" => {
      move_to(&mut en, input, "coordinate", sc)?;
      let amount = input.get("scroll_amount").and_then(Value::as_i64).unwrap_or(3).clamp(1, 50) as i32;
      let dir = input.get("scroll_direction").and_then(Value::as_str).unwrap_or("down");
      let (axis, v) = match dir {
        "up" => (Axis::Vertical, -amount),
        "left" => (Axis::Horizontal, -amount),
        "right" => (Axis::Horizontal, amount),
        _ => (Axis::Vertical, amount),
      };
      with_mods(&mut en, input, |en| e(en.scroll(v, axis)))?;
    }
    "type" => {
      let t = input.get("text").and_then(Value::as_str).unwrap_or("");
      for chunk in t.chars().collect::<Vec<_>>().chunks(40) {
        if STOP.load(Ordering::SeqCst) {
          return Err("Leállítva (Ctrl+Alt+End).".into());
        }
        e(en.text(&chunk.iter().collect::<String>()))?;
        sleep(Duration::from_millis(20));
      }
    }
    "key" => {
      let keys = combo(input.get("text").and_then(Value::as_str).unwrap_or(""))?;
      let rep = input.get("repeat").and_then(Value::as_u64).unwrap_or(1).clamp(1, 100);
      for _ in 0..rep {
        press_combo(&mut en, &keys)?;
        sleep(Duration::from_millis(40));
      }
    }
    "hold_key" => {
      let keys = combo(input.get("text").and_then(Value::as_str).unwrap_or(""))?;
      let d = input.get("duration").and_then(Value::as_f64).unwrap_or(1.0);
      for k in &keys {
        e(en.key(*k, Direction::Press))?;
      }
      let r = wait(d);
      for k in keys.iter().rev() {
        let _ = en.key(*k, Direction::Release);
      }
      r?;
    }
    "wait" => wait(input.get("duration").and_then(Value::as_f64).unwrap_or(1.0))?,
    "cursor_position" => {
      let (x, y) = e(en.location())?;
      let fx = if sc.fx > 0.0 { sc.fx } else { 1.0 };
      let fy = if sc.fy > 0.0 { sc.fy } else { 1.0 };
      let px = ((x - sc.origin_x) as f64 / fx).round() as i64;
      let py = ((y - sc.origin_y) as f64 / fy).round() as i64;
      return Ok(format!("X={px}, Y={py}"));
    }
    other => return Err(format!("Nem támogatott művelet: {other}")),
  }
  Ok("OK".into())
}

#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn kombok() {
    assert_eq!(combo("ctrl+shift+s").unwrap().len(), 3);
    assert!(matches!(combo("Return").unwrap()[0], Key::Return));
    assert!(matches!(combo("+").unwrap()[0], Key::Unicode('+')));
    assert!(combo("nincsilyen").is_err());
  }
  #[test]
  fn atvaltas() {
    let sc = Scale { origin_x: 0, origin_y: 0, fx: 2.0, fy: 2.0, shot_w: 960, shot_h: 540 };
    assert_eq!(point(&serde_json::json!([100, 50]), sc), Some((200, 100)));
  }
}
