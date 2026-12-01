use crate::model::{Chat, Provider};
use crate::tail::{activity_at, folder_name};
use serde::Deserialize;
use std::{collections::HashMap, fs, path::Path, time::SystemTime};

#[derive(Deserialize)]
struct OpenSession {
    #[serde(default)]
    working: bool,
}

pub fn read(home: &Path, now: SystemTime) -> Vec<Chat> {
    let Ok(sessions) = fs::read_dir(home.join("session-state")) else {
        return Vec::new();
    };
    let open: HashMap<String, OpenSession> = fs::read(home.join("open-sessions-state.json"))
        .ok()
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_default();
    sessions
        .flatten()
        .filter(|entry| entry.file_type().is_ok_and(|kind| kind.is_dir()))
        .filter_map(|entry| read_session(&entry.path(), &open, now))
        .collect()
}

fn read_session(dir: &Path, open: &HashMap<String, OpenSession>, now: SystemTime) -> Option<Chat> {
    let (last_activity, recent, asleep) = activity_at(newest_file(dir)?, now)?;
    let workspace = fs::read_to_string(dir.join("workspace.yaml")).ok()?;
    let id = field(&workspace, "id").unwrap_or(dir.file_name()?.to_str()?);
    let cwd = field(&workspace, "cwd")?;
    let working = recent || open.get(id).is_some_and(|session| session.working);
    Some(Chat {
        id: id.into(),
        env_id: "local".into(),
        provider: Provider::Copilot,
        title: folder_name(cwd).unwrap_or(cwd).into(),
        cwd: Some(cwd.into()),
        last_activity,
        working,
        asleep: asleep && !working,
        from_claude: false,
        context_percent: None,
        context_approx: false,
        subagents: Vec::new(),
        more_subagents: 0,
    })
}

fn field<'a>(workspace: &'a str, key: &str) -> Option<&'a str> {
    workspace
        .lines()
        .filter_map(|line| line.split_once(':'))
        .find(|(name, _)| *name == key)
        .map(|(_, value)| {
            let value = value.trim();
            value
                .strip_prefix('\'')
                .and_then(|s| s.strip_suffix('\''))
                .or_else(|| value.strip_prefix('"').and_then(|s| s.strip_suffix('"')))
                .unwrap_or(value)
        })
        .filter(|value| !value.is_empty())
}

fn newest_file(dir: &Path) -> Option<SystemTime> {
    fs::read_dir(dir)
        .ok()?
        .flatten()
        .filter_map(|entry| {
            let kind = entry.file_type().ok()?;
            if kind.is_dir() {
                newest_file(&entry.path())
            } else if kind.is_file() {
                entry.metadata().ok()?.modified().ok()
            } else {
                None
            }
        })
        .max()
}

#[cfg(test)]
mod tests {
    use std::{
        fs,
        time::{Duration, SystemTime},
    };

    #[test]
    fn open_working_flag_and_latest_file_mtime_determine_activity() {
        let home = std::env::temp_dir().join(format!("ag-copilot-{}", std::process::id()));
        let now = SystemTime::now();
        for (id, age) in [("working", 7200), ("sleeping", 7200), ("expired", 90_000)] {
            let session = home.join("session-state").join(id);
            fs::create_dir_all(session.join("nested")).unwrap();
            let workspace = session.join("workspace.yaml");
            fs::write(&workspace, format!("id: {id}\ncwd: 'C:\\Code\\App'\n")).unwrap();
            fs::OpenOptions::new()
                .write(true)
                .open(workspace)
                .unwrap()
                .set_modified(now - Duration::from_secs(100_000))
                .unwrap();
            fs::File::create(session.join("nested/events.jsonl"))
                .unwrap()
                .set_modified(now - Duration::from_secs(age))
                .unwrap();
        }
        fs::write(
            home.join("open-sessions-state.json"),
            r#"{"working":{"working":true},"expired":{"working":true}}"#,
        )
        .unwrap();

        let chats = super::read(&home, now);
        fs::remove_dir_all(home).unwrap();
        assert_eq!(chats.len(), 2);
        let working = chats.iter().find(|c| c.id == "working").unwrap();
        assert!(working.working && !working.asleep);
        assert_eq!(working.title, "App");
        assert_eq!(working.env_id, "local");
        assert_eq!(working.context_percent, None);
        let sleeping = chats.iter().find(|c| c.id == "sleeping").unwrap();
        assert!(!sleeping.working && sleeping.asleep);
    }
}
