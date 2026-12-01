//! Instant sync: native file-change notifications on the folders where the
//! three CLIs write (ReadDirectoryChangesW on Windows, FSEvents on macOS,
//! inotify on Linux). Bursts are folded into one `activity-changed` event
//! after 250 ms; the frontend then asks for a fresh snapshot.

use crate::{activity, claude, codex, copilot};
use notify::{RecommendedWatcher, RecursiveMode, Watcher};
use std::path::PathBuf;
use std::sync::mpsc;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};

const DEBOUNCE: Duration = Duration::from_millis(250);
pub const EVENT: &str = "activity-changed";

/// Folders to watch and whether to include their subfolders.
fn targets() -> Vec<(PathBuf, RecursiveMode)> {
    let copilot_home = copilot::home();
    [
        claude::config_dir().map(|p| (p.join("projects"), RecursiveMode::Recursive)),
        codex::home().map(|p| (p.join("sessions"), RecursiveMode::Recursive)),
        copilot_home.as_ref().map(|p| (p.join("session-state"), RecursiveMode::Recursive)),
        // open-sessions-state.json flips `working` the moment Copilot starts a task.
        copilot_home.map(|p| (p, RecursiveMode::NonRecursive)),
    ]
    .into_iter()
    .flatten()
    .filter(|(path, _)| path.is_dir())
    .collect()
}

pub fn start(app: AppHandle) {
    let (tx, rx) = mpsc::channel::<notify::Result<notify::Event>>();
    let mut watcher: RecommendedWatcher = match notify::recommended_watcher(tx) {
        Ok(w) => w,
        Err(_) => {
            activity::record(
                "App",
                activity::LogLevel::Warn,
                "No se pudo vigilar las carpetas. Se actualiza cada 20 s o con ↻.",
            );
            return;
        }
    };
    let mut count = 0;
    for (path, mode) in targets() {
        if watcher.watch(&path, mode).is_ok() {
            count += 1;
        }
    }
    activity::record("App", activity::LogLevel::Ok, format!("Vigilando {count} carpetas"));

    let started = std::thread::Builder::new()
        .name("activity-watcher".into())
        .spawn(move || {
            // Keep the watcher alive for as long as this thread runs.
            let _watcher = watcher;
            let mut pending: Option<Instant> = None;
            loop {
                let timeout = pending.map_or(Duration::from_secs(3600), |since| {
                    DEBOUNCE.saturating_sub(since.elapsed())
                });
                match rx.recv_timeout(timeout) {
                    Ok(Ok(_)) => {
                        // First change of a burst starts the clock; later ones ride along,
                        // so a session writing non-stop still refreshes every 250 ms.
                        pending.get_or_insert_with(Instant::now);
                    }
                    Ok(Err(_)) => {}
                    Err(mpsc::RecvTimeoutError::Timeout) => {}
                    Err(mpsc::RecvTimeoutError::Disconnected) => break,
                }
                if pending.is_some_and(|since| since.elapsed() >= DEBOUNCE) {
                    pending = None;
                    let _ = app.emit(EVENT, ());
                }
            }
        });
    if started.is_err() {
        activity::record(
            "App",
            activity::LogLevel::Warn,
            "No se pudo iniciar la vigilancia. Se actualiza cada 20 s o con ↻.",
        );
    }
}
