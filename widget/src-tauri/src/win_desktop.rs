use std::path::Path;
use std::process::Command;
use tauri::WebviewWindow;

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
use std::sync::atomic::{AtomicBool, Ordering};

#[cfg(target_os = "windows")]
use windows_sys::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
#[cfg(target_os = "windows")]
use windows_sys::Win32::UI::Shell::{DefSubclassProc, SetWindowSubclass};
#[cfg(target_os = "windows")]
use windows_sys::Win32::UI::WindowsAndMessaging::{
    FindWindowExW, FindWindowW, GetWindow, GetWindowLongPtrW, SetWindowLongPtrW, SetWindowPos,
    GWLP_HWNDPARENT, GWL_EXSTYLE, GW_HWNDPREV, HWND_NOTOPMOST, HWND_TOP, HWND_TOPMOST,
    SWP_FRAMECHANGED, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER, SWP_SHOWWINDOW,
    WINDOWPOS, WM_WINDOWPOSCHANGING, WS_EX_APPWINDOW, WS_EX_TOOLWINDOW,
};

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;
#[cfg(target_os = "windows")]
const SUBCLASS_ID: usize = 0x4B4F_544F; // 'KOTO'
#[cfg(target_os = "windows")]
static PIN_TO_DESKTOP: AtomicBool = AtomicBool::new(true);
#[cfg(target_os = "windows")]
static SUBCLASS_INSTALLED: AtomicBool = AtomicBool::new(false);

#[cfg(target_os = "windows")]
fn to_wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

/// Finds the active top-level Windows desktop host window (`Progman` or the
/// `WorkerW` that currently hosts `SHELLDLL_DefView` — desktop icons & wallpaper).
#[cfg(target_os = "windows")]
unsafe fn find_desktop_host_hwnd() -> HWND {
    let progman_cls = to_wide("Progman");
    let defview_cls = to_wide("SHELLDLL_DefView");
    let workerw_cls = to_wide("WorkerW");

    let progman = FindWindowW(progman_cls.as_ptr(), std::ptr::null());
    if !progman.is_null() {
        let def_view = FindWindowExW(
            progman,
            std::ptr::null_mut(),
            defview_cls.as_ptr(),
            std::ptr::null(),
        );
        if !def_view.is_null() {
            return progman;
        }
    }

    let mut worker = FindWindowExW(
        std::ptr::null_mut(),
        std::ptr::null_mut(),
        workerw_cls.as_ptr(),
        std::ptr::null(),
    );
    while !worker.is_null() {
        let def_view = FindWindowExW(
            worker,
            std::ptr::null_mut(),
            defview_cls.as_ptr(),
            std::ptr::null(),
        );
        if !def_view.is_null() {
            return worker;
        }
        worker = FindWindowExW(
            std::ptr::null_mut(),
            worker,
            workerw_cls.as_ptr(),
            std::ptr::null(),
        );
    }

    progman
}

/// Returns the `hwndInsertAfter` target that places `widget_hwnd` strictly ABOVE
/// `desktop_host` (wallpaper + desktop icons) and BELOW all normal app windows.
#[cfg(target_os = "windows")]
unsafe fn insert_after_above_desktop(widget_hwnd: HWND, desktop_host: HWND) -> HWND {
    if desktop_host.is_null() {
        return HWND_NOTOPMOST;
    }
    let mut prev = GetWindow(desktop_host, GW_HWNDPREV);
    while prev == widget_hwnd {
        prev = GetWindow(prev, GW_HWNDPREV);
    }
    if prev.is_null() {
        HWND_TOP
    } else {
        prev
    }
}

/// Attaches the widget as an *owned* window of the active desktop host (`GWLP_HWNDPARENT`)
/// and returns that desktop host HWND.
///
/// Why Owner + insert-above-desktop (instead of unowned `HWND_BOTTOM` or `SetParent`):
/// 1. Inserting immediately before `desktop_host` (`GW_HWNDPREV`) guarantees the widget sits
///    STRICTLY ABOVE the desktop wallpaper & icons and BELOW normal app windows.
/// 2. Setting `GWLP_HWNDPARENT = desktop_host` makes the widget survive `Win + D` (Show Desktop).
/// 3. Unlike `SetParent`, ownership preserves true top-level WebView2 transparency & input.
#[cfg(target_os = "windows")]
unsafe fn attach_desktop_owner(hwnd: HWND) -> HWND {
    let desktop_host = find_desktop_host_hwnd();
    if desktop_host.is_null() {
        return std::ptr::null_mut();
    }

    let current_owner = GetWindowLongPtrW(hwnd, GWLP_HWNDPARENT) as HWND;
    if current_owner != desktop_host {
        SetWindowLongPtrW(hwnd, GWLP_HWNDPARENT, desktop_host as isize);
    }
    desktop_host
}

#[cfg(target_os = "windows")]
unsafe fn detach_desktop_owner(hwnd: HWND) {
    if GetWindowLongPtrW(hwnd, GWLP_HWNDPARENT) != 0 {
        SetWindowLongPtrW(hwnd, GWLP_HWNDPARENT, 0);
    }
}

#[cfg(target_os = "windows")]
unsafe extern "system" fn desktop_subclass_proc(
    hwnd: HWND,
    msg: u32,
    wparam: WPARAM,
    lparam: LPARAM,
    _uid: usize,
    _ref_data: usize,
) -> LRESULT {
    if msg == WM_WINDOWPOSCHANGING && PIN_TO_DESKTOP.load(Ordering::Relaxed) {
        let wp = lparam as *mut WINDOWPOS;
        if !wp.is_null() && ((*wp).flags & SWP_NOZORDER) == 0 {
            let desktop_host = attach_desktop_owner(hwnd);
            if !desktop_host.is_null() {
                (*wp).hwndInsertAfter = insert_after_above_desktop(hwnd, desktop_host);
            }
        }
    }
    DefSubclassProc(hwnd, msg, wparam, lparam)
}

/// Configures tool-window styles (hidden from Taskbar & Alt+Tab) and installs
/// the desktop-layer subclass hook for clean Windows desktop pinning.
pub fn init_desktop_window(window: &WebviewWindow, pin_mode: &str) {
    #[cfg(target_os = "windows")]
    {
        if let Ok(raw_hwnd) = window.hwnd() {
            let hwnd = raw_hwnd.0 as HWND;
            unsafe {
                let ex_style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
                let new_style =
                    (ex_style | (WS_EX_TOOLWINDOW as isize)) & !(WS_EX_APPWINDOW as isize);
                SetWindowLongPtrW(hwnd, GWL_EXSTYLE, new_style);
                SetWindowPos(
                    hwnd,
                    std::ptr::null_mut(),
                    0,
                    0,
                    0,
                    0,
                    SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED,
                );

                if !SUBCLASS_INSTALLED.swap(true, Ordering::SeqCst) {
                    SetWindowSubclass(hwnd, Some(desktop_subclass_proc), SUBCLASS_ID, 0);
                }
            }
        }
    }
    apply_pin_mode(window, pin_mode);
}

/// Switches window layer between `desktop` (pinned right above wallpaper, below normal apps),
/// `top` (always on top), and `normal` (standard Z-order).
pub fn apply_pin_mode(window: &WebviewWindow, pin_mode: &str) {
    match pin_mode {
        "top" => {
            #[cfg(target_os = "windows")]
            PIN_TO_DESKTOP.store(false, Ordering::SeqCst);
            #[cfg(target_os = "windows")]
            if let Ok(raw_hwnd) = window.hwnd() {
                unsafe {
                    let hwnd = raw_hwnd.0 as HWND;
                    detach_desktop_owner(hwnd);
                    SetWindowPos(
                        hwnd,
                        HWND_TOPMOST,
                        0,
                        0,
                        0,
                        0,
                        SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_SHOWWINDOW,
                    );
                }
            }
            let _ = window.set_always_on_top(true);
        }
        "normal" => {
            #[cfg(target_os = "windows")]
            PIN_TO_DESKTOP.store(false, Ordering::SeqCst);
            let _ = window.set_always_on_top(false);
            #[cfg(target_os = "windows")]
            if let Ok(raw_hwnd) = window.hwnd() {
                unsafe {
                    let hwnd = raw_hwnd.0 as HWND;
                    detach_desktop_owner(hwnd);
                    SetWindowPos(
                        hwnd,
                        HWND_NOTOPMOST,
                        0,
                        0,
                        0,
                        0,
                        SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_SHOWWINDOW,
                    );
                }
            }
        }
        _ => {
            // "desktop": attach as owned window of Progman/WorkerW so it stays strictly
            // ABOVE the desktop wallpaper & survives Win+D, while sitting BELOW normal apps.
            let _ = window.set_always_on_top(false);
            #[cfg(target_os = "windows")]
            {
                PIN_TO_DESKTOP.store(true, Ordering::SeqCst);
                if let Ok(raw_hwnd) = window.hwnd() {
                    unsafe {
                        let hwnd = raw_hwnd.0 as HWND;
                        let desktop_host = attach_desktop_owner(hwnd);
                        let insert_after = insert_after_above_desktop(hwnd, desktop_host);
                        SetWindowPos(
                            hwnd,
                            insert_after,
                            0,
                            0,
                            0,
                            0,
                            SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_SHOWWINDOW,
                        );
                    }
                }
            }
        }
    }
}

/// Manages Windows HKCU Run registry key so the widget starts automatically at login.
pub fn set_windows_autostart(enabled: bool, project_root: &Path) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        let key = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run";
        let value_name = "KotobaStreakWidget";

        if enabled {
            let vbs_launcher = project_root.join("launcher").join("launch-widget.vbs");
            let command_str = if let Ok(exe) = std::env::current_exe() {
                let exe_str = exe.to_string_lossy();
                if exe_str.contains(r"\target\debug\") && vbs_launcher.is_file() {
                    format!("wscript.exe \"{}\"", vbs_launcher.to_string_lossy())
                } else {
                    format!("\"{}\"", exe_str)
                }
            } else if vbs_launcher.is_file() {
                format!("wscript.exe \"{}\"", vbs_launcher.to_string_lossy())
            } else {
                return Err("Không tìm thấy file thực thi của widget.".to_string());
            };

            let status = Command::new("reg")
                .args([
                    "add",
                    key,
                    "/v",
                    value_name,
                    "/t",
                    "REG_SZ",
                    "/d",
                    &command_str,
                    "/f",
                ])
                .creation_flags(CREATE_NO_WINDOW)
                .status()
                .map_err(|e| e.to_string())?;

            if !status.success() {
                return Err("Không thể đăng ký tự khởi động cùng Windows.".to_string());
            }
        } else {
            let _ = Command::new("reg")
                .args(["delete", key, "/v", value_name, "/f"])
                .creation_flags(CREATE_NO_WINDOW)
                .status();
        }
        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (enabled, project_root);
        Ok(())
    }
}

pub fn is_windows_autostart_enabled() -> bool {
    #[cfg(target_os = "windows")]
    {
        let key = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run";
        Command::new("reg")
            .args(["query", key, "/v", "KotobaStreakWidget"])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .map(|out| out.status.success())
            .unwrap_or(false)
    }
    #[cfg(not(target_os = "windows"))]
    {
        false
    }
}

/// Launches the main Kotoba Studio desktop web app using the existing launcher script.
pub fn launch_kotoba_studio(project_root: &Path) -> Result<(), String> {
    let vbs = project_root.join("launcher").join("launch.vbs");
    let ps1 = project_root.join("launcher").join("launch.ps1");

    #[cfg(target_os = "windows")]
    {
        if vbs.is_file() {
            Command::new("wscript.exe")
                .arg(&vbs)
                .current_dir(project_root)
                .spawn()
                .map_err(|e| format!("Không thể mở launch.vbs: {e}"))?;
            return Ok(());
        }
        if ps1.is_file() {
            Command::new("powershell.exe")
                .args([
                    "-NoProfile",
                    "-ExecutionPolicy",
                    "Bypass",
                    "-WindowStyle",
                    "Hidden",
                    "-File",
                ])
                .arg(&ps1)
                .current_dir(project_root)
                .creation_flags(CREATE_NO_WINDOW)
                .spawn()
                .map_err(|e| format!("Không thể mở launch.ps1: {e}"))?;
            return Ok(());
        }
        Command::new("cmd")
            .args(["/C", "start", "", "http://localhost:3001"])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| e.to_string())?;
        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (vbs, ps1);
        Ok(())
    }
}
