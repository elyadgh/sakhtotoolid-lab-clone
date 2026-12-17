use serde::Serialize;
use sim_core::{
    calculate_bearing_life, calculate_bend, calculate_machining, metric_tap_drill_mm,
    BearingInput, BearingResult, BendInput, BendResult, MachiningInput, MachiningResult,
};

#[derive(Serialize)]
pub struct AppInfo {
    name: &'static str,
    version: &'static str,
    engine: &'static str,
}

#[tauri::command]
fn get_app_info() -> AppInfo {
    AppInfo {
        name: "SakhtoToolid Lab",
        version: env!("CARGO_PKG_VERSION"),
        engine: "Rust + Tauri v2 + sim-core",
    }
}

#[tauri::command]
fn rust_calc_machining(input: MachiningInput) -> Result<MachiningResult, String> {
    calculate_machining(&input).map_err(|e| e.to_string())
}

#[tauri::command]
fn rust_calc_bend(input: BendInput) -> Result<BendResult, String> {
    calculate_bend(&input).map_err(|e| e.to_string())
}

#[tauri::command]
fn rust_calc_bearing(input: BearingInput) -> Result<BearingResult, String> {
    calculate_bearing_life(&input).map_err(|e| e.to_string())
}

#[tauri::command]
fn rust_calc_tap_drill(nominal_diameter_mm: f64, pitch_mm: f64) -> Result<f64, String> {
    metric_tap_drill_mm(nominal_diameter_mm, pitch_mm).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_app_info,
            rust_calc_machining,
            rust_calc_bend,
            rust_calc_bearing,
            rust_calc_tap_drill
        ])
        .run(tauri::generate_context!())
        .expect("error while running SakhtoToolid Lab");
}
