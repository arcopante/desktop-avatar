use chrono::{Local, Timelike, Datelike};
use serde::Serialize;

#[derive(Serialize)]
pub struct OsContext {
    pub hour: u32,
    pub minute: u32,
    pub time_of_day: String,
    pub greeting: String,
    pub day_name: String,
}

#[tauri::command]
pub async fn get_context() -> Result<OsContext, String> {
    let now = Local::now();
    let hour = now.hour();
    let minute = now.minute();

    let time_of_day = match hour {
        5..=11 => "morning",
        12..=13 => "noon",
        14..=17 => "afternoon",
        18..=20 => "evening",
        _ => "night",
    };

    let greeting = match hour {
        5..=11 => "¡Buenos días!",
        12..=13 => "¡Buenas tardes!",
        14..=20 => "¡Buenas tardes!",
        _ => "¡Buenas noches!",
    };

    let day_name = match now.weekday() {
        chrono::Weekday::Mon => "Lunes",
        chrono::Weekday::Tue => "Martes",
        chrono::Weekday::Wed => "Miércoles",
        chrono::Weekday::Thu => "Jueves",
        chrono::Weekday::Fri => "Viernes",
        chrono::Weekday::Sat => "Sábado",
        chrono::Weekday::Sun => "Domingo",
    };

    Ok(OsContext {
        hour,
        minute,
        time_of_day: time_of_day.to_string(),
        greeting: greeting.to_string(),
        day_name: day_name.to_string(),
    })
}
