use serde::{Deserialize, Serialize};
use std::f64::consts::PI;

/// Machining cutting parameters input (Turning / Milling)
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MachiningInput {
    /// Workpiece or cutter diameter in mm
    pub diameter_mm: f64,
    /// Cutting speed Vc in m/min
    pub cutting_speed_m_min: f64,
    /// Feed per revolution (mm/rev) for turning, or feed per tooth (mm/tooth) for milling
    pub feed_per_unit_mm: f64,
    /// Number of flutes/teeth (1 for turning)
    pub flutes: u32,
    /// Depth of cut ap in mm
    pub depth_of_cut_mm: f64,
    /// Width of cut ae in mm (optional, used for milling MRR)
    pub width_of_cut_mm: Option<f64>,
}

/// Machining calculation output
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MachiningResult {
    pub spindle_rpm: f64,
    pub table_feed_mm_min: f64,
    /// Material Removal Rate in cm^3/min
    pub mrr_cm3_min: f64,
}

pub fn calculate_machining(input: &MachiningInput) -> Result<MachiningResult, &'static str> {
    if input.diameter_mm <= 0.0 || input.cutting_speed_m_min <= 0.0 || input.flutes == 0 {
        return Err("Diameter, cutting speed, and flutes must be positive");
    }
    let rpm = (1000.0 * input.cutting_speed_m_min) / (PI * input.diameter_mm);
    let table_feed = rpm * input.feed_per_unit_mm * (input.flutes as f64);
    let mrr_cm3_min = match input.width_of_cut_mm {
        Some(ae) if ae > 0.0 => (input.depth_of_cut_mm * ae * table_feed) / 1000.0,
        _ => input.cutting_speed_m_min * input.feed_per_unit_mm * input.depth_of_cut_mm,
    };
    Ok(MachiningResult {
        spindle_rpm: rpm,
        table_feed_mm_min: table_feed,
        mrr_cm3_min,
    })
}

/// Sheet metal bend calculation input
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BendInput {
    /// Inside bend radius R (mm)
    pub inside_radius_mm: f64,
    /// Sheet thickness T (mm)
    pub thickness_mm: f64,
    /// Bend angle in degrees (0..180)
    pub angle_deg: f64,
    /// K-factor (typically 0.30..0.50)
    pub k_factor: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BendResult {
    pub bend_allowance_mm: f64,
    pub outside_setback_mm: f64,
    pub bend_deduction_mm: f64,
}

pub fn calculate_bend(input: &BendInput) -> Result<BendResult, &'static str> {
    if input.thickness_mm <= 0.0 || input.angle_deg <= 0.0 || input.angle_deg >= 180.0 {
        return Err("Invalid thickness or bend angle");
    }
    let angle_rad = input.angle_deg.to_radians();
    let ba = angle_rad * (input.inside_radius_mm + input.k_factor * input.thickness_mm);
    let ossb = (angle_rad / 2.0).tan() * (input.inside_radius_mm + input.thickness_mm);
    let bd = 2.0 * ossb - ba;
    Ok(BendResult {
        bend_allowance_mm: ba,
        outside_setback_mm: ossb,
        bend_deduction_mm: bd,
    })
}

/// Bearing L10 rating life (ISO 281)
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BearingInput {
    /// Basic dynamic load rating C (kN)
    pub dynamic_load_c_kn: f64,
    /// Equivalent dynamic bearing load P (kN)
    pub equivalent_load_p_kn: f64,
    /// Speed in RPM
    pub rpm: f64,
    /// True for ball bearings (p=3), false for roller bearings (p=10/3)
    pub is_ball_bearing: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BearingResult {
    pub l10_millions_rev: f64,
    pub l10h_hours: f64,
}

pub fn calculate_bearing_life(input: &BearingInput) -> Result<BearingResult, &'static str> {
    if input.dynamic_load_c_kn <= 0.0 || input.equivalent_load_p_kn <= 0.0 || input.rpm <= 0.0 {
        return Err("Load ratings and RPM must be positive");
    }
    let p = if input.is_ball_bearing { 3.0 } else { 10.0 / 3.0 };
    let l10 = (input.dynamic_load_c_kn / input.equivalent_load_p_kn).powf(p);
    let l10h = (1_000_000.0 / (60.0 * input.rpm)) * l10;
    Ok(BearingResult {
        l10_millions_rev: l10,
        l10h_hours: l10h,
    })
}

/// Tap drill size (Metric ISO standard: D_drill = D_nominal - pitch)
pub fn metric_tap_drill_mm(nominal_diameter_mm: f64, pitch_mm: f64) -> Result<f64, &'static str> {
    if nominal_diameter_mm <= pitch_mm || pitch_mm <= 0.0 {
        return Err("Invalid thread diameter or pitch");
    }
    Ok(nominal_diameter_mm - pitch_mm)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_machining_turning() {
        let res = calculate_machining(&MachiningInput {
            diameter_mm: 50.0,
            cutting_speed_m_min: 150.0,
            feed_per_unit_mm: 0.2,
            flutes: 1,
            depth_of_cut_mm: 2.0,
            width_of_cut_mm: None,
        })
        .unwrap();
        assert!((res.spindle_rpm - 954.93).abs() < 0.1);
        assert!((res.mrr_cm3_min - 60.0).abs() < 0.01);
    }

    #[test]
    fn test_bend_90_deg() {
        let res = calculate_bend(&BendInput {
            inside_radius_mm: 2.0,
            thickness_mm: 2.0,
            angle_deg: 90.0,
            k_factor: 0.4,
        })
        .unwrap();
        assert!((res.bend_allowance_mm - 4.398).abs() < 0.01);
        assert!((res.outside_setback_mm - 4.0).abs() < 0.01);
        assert!((res.bend_deduction_mm - 3.602).abs() < 0.01);
    }

    #[test]
    fn test_bearing_l10() {
        let res = calculate_bearing_life(&BearingInput {
            dynamic_load_c_kn: 30.0,
            equivalent_load_p_kn: 3.0,
            rpm: 1500.0,
            is_ball_bearing: true,
        })
        .unwrap();
        assert!((res.l10_millions_rev - 1000.0).abs() < 0.01);
        assert!((res.l10h_hours - 11111.11).abs() < 0.1);
    }

    #[test]
    fn test_metric_tap_drill() {
        let d = metric_tap_drill_mm(10.0, 1.5).unwrap();
        assert!((d - 8.5).abs() < 1e-6);
    }
}
