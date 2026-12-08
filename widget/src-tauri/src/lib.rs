mod settings;
mod study_state;
mod win_desktop;

use notify::{Event, RecommendedWatcher, RecursiveMode, Watcher};
use settings::{load_settings, resolve_project_root, save_settings, WidgetSettings};
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::mpsc::channel;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use study_state::{read_streak_snapshot, StreakSnapshot};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, State, WindowEvent};

struct AppState {
    project_root: PathBuf,
    settings: Mutex<WidgetSettings>,
}

#[tauri::command]
fn get_streak_snapshot(state: State<'_, AppState>) -> StreakSnapshot {
    read_streak_snapshot(&state.project_root)
}

#[tauri::command]
fn get_widget_settings(state: State<'_, AppState>) -> WidgetSettings {
    let mut cfg = state.settings.lock().unwrap().clone();
    cfg.auto_start = win_desktop::is_windows_autostart_enabled();
    cfg
}

#[tauri::command]
fn update_widget_settings(
    app: AppHandle,
    state: State<'_, AppState>,
    settings: WidgetSettings,
) -> Result<WidgetSettings, String> {
    let mut sanitized = settings;
    sanitized.opacity = sanitized.opacity.min(85);
    sanitized.width = sanitized.width.clamp(300, 720);
    sanitized.height = sanitized.height.clamp(350, 820);

    let prev_auto_start = state.settings.lock().unwrap().auto_start;
    if sanitized.auto_start != prev_auto_start {
        win_desktop::set_windows_autostart(sanitized.auto_start, &state.project_root)?;
    }

    if let Some(window) = app.get_webview_window("main") {
        win_desktop::apply_pin_mode(&window, &sanitized.pin_mode);
    }

    {
        let mut guard = state.settings.lock().unwrap();
        *guard = sanitized.clone();
    }
    save_settings(&state.project_root, &sanitized)?;
    let _ = app.emit("settings-updated", &sanitized);
    Ok(sanitized)
}

#[tauri::command]
fn launch_kotoba_studio(state: State<'_, AppState>) -> Result<(), String> {
    win_desktop::launch_kotoba_studio(&state.project_root)
}

fn spawn_study_state_watcher(app: AppHandle, project_root: PathBuf) {
    std::thread::spawn(move || {
        let data_dir = project_root.join("data");
        let _ = std::fs::create_dir_all(&data_dir);

        let (tx, rx) = channel::<notify::Result<Event>>();
        let mut watcher: RecommendedWatcher = match notify::recommended_watcher(move |res| {
            let _ = tx.send(res);
        }) {
            Ok(w) => w,
            Err(_) => return,
        };

        if watcher
            .watch(&data_dir, RecursiveMode::NonRecursive)
            .is_err()
        {
            return;
        }

        let mut last_emit = Instant::now() - Duration::from_secs(10);

        loop {
            match rx.recv() {
                Ok(Ok(event)) => {
                    let touches_study_state = event.paths.iter().any(|p| {
                        p.file_name()
                            .and_then(|n| n.to_str())
                            .map(|name| name.starts_with("study-state.json"))
                            .unwrap_or(false)
                    });

                    if touches_study_state && last_emit.elapsed() >= Duration::from_millis(180) {
                        // Brief settle wait for atomic rename / flush
                        std::thread::sleep(Duration::from_millis(90));
                        let snapshot = read_streak_snapshot(&project_root);
                        let _ = app.emit("streak-updated", &snapshot);
                        last_emit = Instant::now();
                    }
                }
                Ok(Err(_)) => continue,
                Err(_) => break,
            }
        }
    });
}

fn update_settings_from_tray(app: &AppHandle, mutate: impl FnOnce(&mut WidgetSettings)) {
    let state = app.state::<AppState>();
    let updated = {
        let mut guard = state.settings.lock().unwrap();
        let prev_auto = guard.auto_start;
        mutate(&mut guard);
        if guard.auto_start != prev_auto {
            let _ = win_desktop::set_windows_autostart(guard.auto_start, &state.project_root);
        }
        guard.clone()
    };

    if let Some(window) = app.get_webview_window("main") {
        win_desktop::apply_pin_mode(&window, &updated.pin_mode);
    }
    let _ = save_settings(&state.project_root, &updated);
    let _ = app.emit("settings-updated", &updated);
}

fn setup_tray(app: &AppHandle) -> tauri::Result<()> {
    let toggle_show = MenuItem::with_id(app, "toggle_show", "Hiện / Ẩn Lịch Streak", true, None::<&str>)?;
    let open_app = MenuItem::with_id(app, "open_app", "Mở Kotoba Studio", true, None::<&str>)?;
    let sep1 = PredefinedMenuItem::separator(app)?;
    let pin_desktop = MenuItem::with_id(app, "pin_desktop", "Chế độ: Dính nền Desktop", true, None::<&str>)?;
    let pin_top = MenuItem::with_id(app, "pin_top", "Chế độ: Luôn nổi trên cùng", true, None::<&str>)?;
    let pin_normal = MenuItem::with_id(app, "pin_normal", "Chế độ: Bình thường", true, None::<&str>)?;
    let sep2 = PredefinedMenuItem::separator(app)?;
    let toggle_lock = MenuItem::with_id(app, "toggle_lock", "Khóa / Mở khóa vị trí", true, None::<&str>)?;
    let toggle_autostart = MenuItem::with_id(app, "toggle_autostart", "Bật / Tắt tự mở cùng Windows", true, None::<&str>)?;
    let sep3 = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, "quit", "Thoát Widget", true, None::<&str>)?;

    let menu = Menu::with_items(
        app,
        &[
            &toggle_show,
            &open_app,
            &sep1,
            &pin_desktop,
            &pin_top,
            &pin_normal,
            &sep2,
            &toggle_lock,
            &toggle_autostart,
            &sep3,
            &quit,
        ],
    )?;

    let mut builder = TrayIconBuilder::new()
        .menu(&menu)
        .tooltip("Kotoba Streak Widget")
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "toggle_show" => {
                if let Some(win) = app.get_webview_window("main") {
                    if win.is_visible().unwrap_or(true) {
                        let _ = win.hide();
                    } else {
                        let _ = win.show();
                        let pin_mode = app.state::<AppState>().settings.lock().unwrap().pin_mode.clone();
                        win_desktop::apply_pin_mode(&win, &pin_mode);
                    }
                }
            }
            "open_app" => {
                let root = app.state::<AppState>().project_root.clone();
                let _ = win_desktop::launch_kotoba_studio(&root);
            }
            "pin_desktop" => update_settings_from_tray(app, |s| s.pin_mode = "desktop".to_string()),
            "pin_top" => update_settings_from_tray(app, |s| s.pin_mode = "top".to_string()),
            "pin_normal" => update_settings_from_tray(app, |s| s.pin_mode = "normal".to_string()),
            "toggle_lock" => update_settings_from_tray(app, |s| s.locked = !s.locked),
            "toggle_autostart" => update_settings_from_tray(app, |s| s.auto_start = !s.auto_start),
            "quit" => {
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let app = tray.app_handle();
                if let Some(win) = app.get_webview_window("main") {
                    if win.is_visible().unwrap_or(true) {
                        let _ = win.hide();
                    } else {
                        let _ = win.show();
                        let pin_mode = app.state::<AppState>().settings.lock().unwrap().pin_mode.clone();
                        win_desktop::apply_pin_mode(&win, &pin_mode);
                    }
                }
            }
        });

    if let Some(icon) = app.default_window_icon().cloned() {
        builder = builder.icon(icon);
    }

    builder.build(app)?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let project_root = resolve_project_root();
    let mut initial_settings = load_settings(&project_root);
    initial_settings.auto_start = win_desktop::is_windows_autostart_enabled();

    tauri::Builder::default()
        .manage(AppState {
            project_root: project_root.clone(),
            settings: Mutex::new(initial_settings.clone()),
        })
        .invoke_handler(tauri::generate_handler![
            get_streak_snapshot,
            get_widget_settings,
            update_widget_settings,
            launch_kotoba_studio,
        ])
        .setup(move |app| {
            let handle = app.handle().clone();
            setup_tray(&handle)?;

            if let Some(window) = app.get_webview_window("main") {
                // Restore saved size (logical CSS pixels for crisp HiDPI scaling) and desktop position
                let _ = window.set_size(LogicalSize::new(
                    initial_settings.width as f64,
                    initial_settings.height as f64,
                ));

                if let (Some(x), Some(y)) = (initial_settings.x, initial_settings.y) {
                    let _ = window.set_position(PhysicalPosition::new(x, y));
                } else if let Ok(Some(monitor)) = window.current_monitor() {
                    // Default placement: neat top-right corner of the primary desktop
                    let mon_size = monitor.size();
                    let scale = monitor.scale_factor();
                    let margin = (24.0 * scale).round() as i32;
                    let win_w = (initial_settings.width as f64 * scale).round() as i32;
                    let default_x = (mon_size.width as i32 - win_w - margin).max(margin);
                    let _ = window.set_position(PhysicalPosition::new(default_x, margin));
                }

                win_desktop::init_desktop_window(&window, &initial_settings.pin_mode);

                // Persist moved/resized geometry across restarts (cache scale factor to avoid re-entrant Win32 queries)
                let app_for_events = handle.clone();
                let cached_scale = Arc::new(AtomicU64::new(
                    window.scale_factor().unwrap_or(1.0).max(0.5).to_bits(),
                ));
                let scale_for_events = Arc::clone(&cached_scale);
                window.on_window_event(move |event| match event {
                    WindowEvent::ScaleFactorChanged { scale_factor, .. } => {
                        scale_for_events
                            .store(scale_factor.max(0.5).to_bits(), Ordering::Relaxed);
                    }
                    WindowEvent::Moved(pos) => {
                        let state = app_for_events.state::<AppState>();
                        let snapshot = {
                            let mut cfg = state.settings.lock().unwrap();
                            if cfg.x == Some(pos.x) && cfg.y == Some(pos.y) {
                                None
                            } else {
                                cfg.x = Some(pos.x);
                                cfg.y = Some(pos.y);
                                Some(cfg.clone())
                            }
                        };
                        if let Some(cfg) = snapshot {
                            let _ = save_settings(&state.project_root, &cfg);
                        }
                    }
                    WindowEvent::Resized(size) => {
                        let scale = f64::from_bits(scale_for_events.load(Ordering::Relaxed)).max(0.5);
                        let logical_w = (size.width as f64 / scale).round() as u32;
                        let logical_h = (size.height as f64 / scale).round() as u32;
                        if logical_w >= 300 && logical_h >= 350 {
                            let state = app_for_events.state::<AppState>();
                            let snapshot = {
                                let mut cfg = state.settings.lock().unwrap();
                                if cfg.width == logical_w && cfg.height == logical_h {
                                    None
                                } else {
                                    cfg.width = logical_w;
                                    cfg.height = logical_h;
                                    Some(cfg.clone())
                                }
                            };
                            if let Some(cfg) = snapshot {
                                let _ = save_settings(&state.project_root, &cfg);
                            }
                        }
                    }
                    _ => {}
                });
            }

            spawn_study_state_watcher(handle, project_root.clone());
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Kotoba Streak Widget");
}
