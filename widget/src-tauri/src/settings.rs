use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WidgetSettings {
    #[serde(default = "default_theme")]
    pub theme: String,
    #[serde(default = "default_opacity")]
    pub opacity: u8,
    #[serde(default = "default_pin_mode")]
    pub pin_mode: String,
    #[serde(default)]
    pub locked: bool,
    #[serde(default)]
    pub auto_start: bool,
    #[serde(default)]
    pub x: Option<i32>,
    #[serde(default)]
    pub y: Option<i32>,
    #[serde(default = "default_width")]
    pub width: u32,
    #[serde(default = "default_height")]
    pub height: u32,
}

fn default_theme() -> String {
    "dark".to_string()
}

fn default_opacity() -> u8 {
    42
}

fn default_pin_mode() -> String {
    "desktop".to_string()
}

fn default_width() -> u32 {
    360
}

fn default_height() -> u32 {
    430
}

impl Default for WidgetSettings {
    fn default() -> Self {
        Self {
            theme: default_theme(),
            opacity: default_opacity(),
            pin_mode: default_pin_mode(),
            locked: false,
            auto_start: false,
            x: None,
            y: None,
            width: default_width(),
            height: default_height(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
struct AppDataBootstrap {
    project_root: Option<String>,
}

fn appdata_dir() -> PathBuf {
    if let Ok(appdata) = std::env::var("APPDATA") {
        return PathBuf::from(appdata).join("KotobaStreakWidget");
    }
    std::env::temp_dir().join("KotobaStreakWidget")
}

fn is_kotoba_root(dir: &Path) -> bool {
    dir.join("data").is_dir() && dir.join("launcher").is_dir()
}

fn find_root_upwards(start: &Path) -> Option<PathBuf> {
    let mut cur = Some(start);
    while let Some(dir) = cur {
        if is_kotoba_root(dir) {
            return Some(dir.to_path_buf());
        }
        cur = dir.parent();
    }
    None
}

/// Resolves the Kotoba Studio project root (where `data/` and `launcher/` live),
/// caching it in `%APPDATA%/KotobaStreakWidget/bootstrap.json` so installed binaries
/// always find `data/study-state.json` even when launched from outside the repo.
pub fn resolve_project_root() -> PathBuf {
    if let Ok(env_root) = std::env::var("KOTOBA_PROJECT_ROOT") {
        let p = PathBuf::from(env_root);
        if p.is_dir() {
            save_bootstrap_root(&p);
            return p;
        }
    }

    if let Ok(exe) = std::env::current_exe() {
        if let Some(exe_dir) = exe.parent() {
            if let Some(found) = find_root_upwards(exe_dir) {
                save_bootstrap_root(&found);
                return found;
            }
        }
    }

    if let Ok(cwd) = std::env::current_dir() {
        if let Some(found) = find_root_upwards(&cwd) {
            save_bootstrap_root(&found);
            return found;
        }
    }

    let bootstrap_file = appdata_dir().join("bootstrap.json");
    if let Ok(content) = fs::read_to_string(&bootstrap_file) {
        if let Ok(cfg) = serde_json::from_str::<AppDataBootstrap>(&content) {
            if let Some(root_str) = cfg.project_root {
                let p = PathBuf::from(root_str);
                if p.is_dir() {
                    return p;
                }
            }
        }
    }

    std::env::current_dir().unwrap_or_else(|_| PathBuf::from("."))
}

fn save_bootstrap_root(root: &Path) {
    let dir = appdata_dir();
    if fs::create_dir_all(&dir).is_ok() {
        let payload = AppDataBootstrap {
            project_root: Some(root.to_string_lossy().to_string()),
        };
        if let Ok(json) = serde_json::to_string_pretty(&payload) {
            let _ = fs::write(dir.join("bootstrap.json"), json);
        }
    }
}

pub fn settings_file_path(project_root: &Path) -> PathBuf {
    let data_dir = project_root.join("data");
    if data_dir.is_dir() {
        return data_dir.join("widget-settings.json");
    }
    appdata_dir().join("widget-settings.json")
}

pub fn load_settings(project_root: &Path) -> WidgetSettings {
    let path = settings_file_path(project_root);
    if let Ok(raw) = fs::read_to_string(&path) {
        if let Ok(mut parsed) = serde_json::from_str::<WidgetSettings>(&raw) {
            parsed.opacity = parsed.opacity.min(85);
            parsed.width = parsed.width.clamp(300, 720);
            parsed.height = parsed.height.clamp(350, 820);
            return parsed;
        }
    }
    WidgetSettings::default()
}

pub fn save_settings(project_root: &Path, settings: &WidgetSettings) -> Result<(), String> {
    let path = settings_file_path(project_root);
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let json = serde_json::to_string_pretty(settings).map_err(|e| e.to_string())?;
    fs::write(&path, json).map_err(|e| e.to_string())
}
