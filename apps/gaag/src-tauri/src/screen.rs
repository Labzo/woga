use base64::Engine;
use xcap::image::{codecs::jpeg::JpegEncoder, imageops::FilterType, DynamicImage};
use xcap::Monitor;

use crate::{Scale, Shot};

fn primary() -> Result<Monitor, String> {
  let all = Monitor::all().map_err(|e| format!("Képernyő nem érhető el: {e}"))?;
  let mut first = None;
  for m in all {
    if m.is_primary().unwrap_or(false) {
      return Ok(m);
    }
    if first.is_none() {
      first = Some(m);
    }
  }
  first.ok_or_else(|| "Nincs képernyő.".to_string())
}

/// Kép a fő képernyőről; `region` (a korábbi kép koordinátáiban) esetén csak azt a részt vágja ki.
/// A kép hosszabbik oldala legfeljebb `max_edge` (a modell képhatára 2576 px).
pub fn capture(max_edge: u32, region: Option<[f64; 4]>, prev: Scale) -> Result<(Shot, Scale), String> {
  let max_edge = max_edge.clamp(640, 2576);
  let m = primary()?;
  let ox = m.x().unwrap_or(0);
  let oy = m.y().unwrap_or(0);
  let img = m.capture_image().map_err(|e| format!("Képernyőkép hiba: {e}"))?;
  let mut img = DynamicImage::ImageRgba8(img);
  let (rw, rh) = (img.width(), img.height());

  if let Some([x0, y0, x1, y1]) = region {
    let (fx, fy) = if prev.fx > 0.0 { (prev.fx, prev.fy) } else { (1.0, 1.0) };
    let ax = (x0.min(x1) * fx).max(0.0) as u32;
    let ay = (y0.min(y1) * fy).max(0.0) as u32;
    let bx = ((x0.max(x1) * fx) as u32).min(rw);
    let by = ((y0.max(y1) * fy) as u32).min(rh);
    if bx <= ax + 4 || by <= ay + 4 {
      return Err("Túl kicsi nagyítási terület.".into());
    }
    img = img.crop_imm(ax, ay, bx - ax, by - ay);
  }

  let (w, h) = (img.width(), img.height());
  let long = w.max(h);
  let out = if long > max_edge {
    let k = max_edge as f64 / long as f64;
    img.resize_exact(((w as f64) * k).round() as u32, ((h as f64) * k).round() as u32, FilterType::Triangle)
  } else {
    img
  };
  let (sw, sh) = (out.width(), out.height());
  let mut buf = Vec::new();
  JpegEncoder::new_with_quality(&mut buf, 80)
    .encode_image(&out.to_rgb8())
    .map_err(|e| format!("JPEG hiba: {e}"))?;
  let shot = Shot { data: base64::engine::general_purpose::STANDARD.encode(&buf), width: sw, height: sh };
  let scale = Scale { origin_x: ox, origin_y: oy, fx: rw as f64 / sw as f64, fy: rh as f64 / sh as f64, shot_w: sw, shot_h: sh };
  Ok((shot, scale))
}
