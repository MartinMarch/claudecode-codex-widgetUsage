use crate::chats_claude::start_cwd;
use crate::model::Provider;
use crate::tail::folder_name;
use chrono::{DateTime, SecondsFormat, Utc};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};
use std::fs::{self, File};
use std::io::{BufRead, BufReader, Read};
use std::path::{Component, Path, PathBuf};
use std::time::{Duration, SystemTime};

const DAY: u64 = 86_400;
const MASCOT_LIMIT: u64 = 64 * 1024;

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentInfo {
    pub name: String,
    pub description: String,
    pub model: Option<String>,
    pub tools: Vec<String>,
    pub team: Option<String>,
    pub runs_on: Provider,
    pub scope: String,
    pub path: String,
    pub mascot_svg: Option<String>,
    pub stats: AgentStats,
}

#[derive(Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentStats {
    pub runs: u32,
    pub avg_tokens: Option<u64>,
    pub last_used: Option<String>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TeamInfo {
    pub name: String,
    pub title: String,
    pub description: String,
    pub lead: Option<String>,
    pub members: Vec<String>,
    pub mascot_svg: Option<String>,
}

struct AgentFolder {
    path: PathBuf,
    cwd: Option<PathBuf>,
    scope: String,
}

fn entries(dir: &Path) -> impl Iterator<Item = fs::DirEntry> {
    fs::read_dir(dir)
        .into_iter()
        .flatten()
        .filter_map(Result::ok)
}

fn project_dirs(root: &Path) -> impl Iterator<Item = PathBuf> {
    entries(&root.join("projects"))
        .filter(|entry| entry.file_type().is_ok_and(|kind| kind.is_dir()))
        .map(|entry| entry.path())
}

fn has_extension(path: &Path, extension: &str) -> bool {
    path.extension().and_then(|value| value.to_str()) == Some(extension)
}

fn recent(modified: SystemTime, now: SystemTime, days: u64) -> bool {
    now.duration_since(modified).unwrap_or_default() <= Duration::from_secs(days * DAY)
}

fn modified(path: &Path) -> Option<SystemTime> {
    fs::metadata(path).ok()?.modified().ok()
}

fn folders(root: &Path, now: SystemTime) -> Vec<AgentFolder> {
    let mut folders = Vec::new();
    let mut seen = BTreeSet::new();
    if let Ok(path) = root.join("agents").canonicalize() {
        if path.is_dir() {
            seen.insert(path.clone());
            folders.push(AgentFolder {
                path,
                cwd: None,
                scope: "Usuario".into(),
            });
        }
    }

    for path in project_dirs(root).flat_map(|project| entries(&project).map(|entry| entry.path())) {
        if !has_extension(&path, "jsonl")
            || !path.is_file()
            || !modified(&path).is_some_and(|at| recent(at, now, 7))
        {
            continue;
        }
        let Some(cwd) = start_cwd(&path) else {
            continue;
        };
        let project = Path::new(&cwd);
        if !project.is_absolute() {
            continue;
        }
        let Some(scope) = folder_name(&cwd) else {
            continue;
        };
        if let Ok(path) = project.join(".claude/agents").canonicalize() {
            if path.is_dir() && seen.insert(path.clone()) {
                folders.push(AgentFolder {
                    path,
                    cwd: project.canonicalize().ok(),
                    scope: scope.into(),
                });
            }
        }
    }
    folders
}

fn markdown_in(folder: &Path, path: &Path) -> Option<PathBuf> {
    if !has_extension(path, "md") {
        return None;
    }
    let path = path.canonicalize().ok()?;
    (has_extension(&path, "md") && path.parent() == Some(folder) && path.is_file()).then_some(path)
}

pub fn checked_path(root: &Path, path: &Path, now: SystemTime) -> Option<PathBuf> {
    if !path.is_absolute() || !has_extension(path, "md") {
        return None;
    }
    let path = path.canonicalize().ok()?;
    if !has_extension(&path, "md") || !path.is_file() {
        return None;
    }
    folders(root, now)
        .iter()
        .any(|folder| path.parent() == Some(folder.path.as_path()))
        .then_some(path)
}

pub fn open(path: &Path) -> bool {
    use std::process::Command;

    #[cfg(windows)]
    let shell_path = {
        let Some(path) = path.to_str() else {
            return false;
        };
        if let Some(unc) = path.strip_prefix(r"\\?\UNC\") {
            format!(r"\\{unc}")
        } else {
            path.strip_prefix(r"\\?\").unwrap_or(path).to_owned()
        }
    };
    #[cfg(windows)]
    let path = Path::new(&shell_path);

    let search_path = std::env::var_os("PATH").unwrap_or_default();
    let editor = std::env::split_paths(&search_path)
        .filter(|dir| dir.is_absolute())
        .find_map(|dir| {
            let names = if cfg!(windows) {
                &["code.exe", "code.cmd"][..]
            } else {
                &["code"][..]
            };
            names
                .iter()
                .map(|name| dir.join(name))
                .find(|path| path.is_file())
        });

    if let Some(editor) = editor {
        // `code.cmd` is a batch shim next to the real `Code.exe` (bin\..\Code.exe).
        // Launching the exe directly avoids a hidden console that a windowed app
        // can lose the launch in.
        #[cfg(windows)]
        if has_extension(&editor, "cmd") {
            if let Some(exe) = editor
                .parent()
                .and_then(Path::parent)
                .map(|dir| dir.join("Code.exe"))
                .filter(|exe| exe.is_file())
            {
                return Command::new(exe).arg("--new-window").arg(path).spawn().is_ok();
            }
        }
        #[cfg(windows)]
        if has_extension(&editor, "cmd") {
            use std::os::windows::process::CommandExt;

            let Some(system_root) = std::env::var_os("SystemRoot") else {
                return false;
            };
            if editor.to_string_lossy().contains('"') || shell_path.contains('"') {
                return false;
            }
            // Keep paths out of the command text. Quoted expansion with delayed
            // expansion disabled preserves shell characters in file names.
            return Command::new(PathBuf::from(system_root).join("System32/cmd.exe"))
                .args(["/d", "/v:off", "/s", "/c"])
                // A new window keeps the file local: VS Code otherwise sends it to the
                // last active window, which may be a remote (SSH) one where it fails.
                .raw_arg(r#"""%AG_WORKSHOP_EDITOR%" --new-window "%AG_WORKSHOP_FILE%"""#)
                .env("AG_WORKSHOP_EDITOR", editor)
                .env("AG_WORKSHOP_FILE", path)
                .creation_flags(0x0800_0000) // CREATE_NO_WINDOW
                .spawn()
                .is_ok();
        }
        return Command::new(editor).arg("--new-window").arg(path).spawn().is_ok();
    }

    #[cfg(windows)]
    {
        use std::{os::windows::ffi::OsStrExt, ptr};
        use windows_sys::Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL};

        let path: Vec<u16> = path.as_os_str().encode_wide().chain([0]).collect();
        // SAFETY: path is a NUL-terminated UTF-16 string valid for this call.
        let result = unsafe {
            ShellExecuteW(
                ptr::null_mut(),
                ptr::null(),
                path.as_ptr(),
                ptr::null(),
                ptr::null(),
                SW_SHOWNORMAL,
            )
        };
        result as isize > 32
    }
    #[cfg(not(windows))]
    {
        let opener = if cfg!(target_os = "macos") {
            "open"
        } else {
            "xdg-open"
        };
        Command::new(opener).arg(path).spawn().is_ok()
    }
}

fn frontmatter(path: &Path) -> Option<BTreeMap<String, String>> {
    let mut fields = BTreeMap::new();
    let mut in_block = false;
    for line in BufReader::new(File::open(path).ok()?)
        .lines()
        .map_while(Result::ok)
    {
        let line = line.trim();
        if line == "---" {
            if in_block {
                return Some(fields);
            }
            in_block = true;
        } else if in_block {
            if let Some((key, value)) = line.split_once(':') {
                let value = unquote(value.trim());
                if !value.is_empty() {
                    fields.insert(key.trim().to_owned(), value.to_owned());
                }
            }
        }
    }
    Some(BTreeMap::new())
}

fn unquote(value: &str) -> &str {
    ['"', '\'']
        .iter()
        .find_map(|&quote| value.strip_prefix(quote)?.strip_suffix(quote))
        .unwrap_or(value)
}

fn runner(fields: &BTreeMap<String, String>) -> Provider {
    match fields.get("runs-on").map(String::as_str) {
        Some("codex") => Provider::Codex,
        Some("copilot") => Provider::Copilot,
        _ => Provider::Claude,
    }
}

fn definitions(
    folder: &AgentFolder,
) -> impl Iterator<Item = (PathBuf, String, BTreeMap<String, String>)> + '_ {
    let mut seen = BTreeSet::new();
    let mut paths: Vec<_> = entries(&folder.path)
        .filter_map(|entry| markdown_in(&folder.path, &entry.path()))
        .collect();
    paths.sort_unstable();
    paths.into_iter().filter_map(move |path| {
        if !seen.insert(path.clone()) {
            return None;
        }
        let mut fields = frontmatter(&path)?;
        let name = fields
            .remove("name")
            .unwrap_or(path.file_stem()?.to_str()?.to_owned());
        Some((path, name, fields))
    })
}

#[derive(Default)]
pub struct Runners {
    user: BTreeMap<String, Provider>,
    projects: BTreeMap<PathBuf, BTreeMap<String, Provider>>,
}

impl Runners {
    pub fn read(root: &Path, now: SystemTime) -> Self {
        let mut runners = Self::default();
        for folder in folders(root, now) {
            let target = match &folder.cwd {
                Some(cwd) => runners.projects.entry(cwd.clone()).or_default(),
                None => &mut runners.user,
            };
            target.extend(definitions(&folder).map(|(_, name, fields)| (name, runner(&fields))));
        }
        runners
    }

    pub fn for_agent(&self, cwd: Option<&str>, name: &str) -> Option<Provider> {
        cwd.and_then(|cwd| Path::new(cwd).canonicalize().ok())
            .and_then(|cwd| self.projects.get(&cwd))
            .and_then(|agents| agents.get(name))
            .or_else(|| self.user.get(name))
            .copied()
    }
}

fn mascot(root: &Path, name: &str) -> Option<String> {
    let mut parts = Path::new(name).components();
    if !matches!(parts.next(), Some(Component::Normal(_)))
        || parts.next().is_some()
        || name.contains(['/', '\\', ':'])
    {
        return None;
    }
    let dir = root.join("agent-workshop/mascots").canonicalize().ok()?;
    let path = dir.join(format!("{name}.svg")).canonicalize().ok()?;
    if path.parent() != Some(&dir) || !path.is_file() {
        return None;
    }
    let mut svg = String::new();
    File::open(path)
        .ok()?
        .take(MASCOT_LIMIT)
        .read_to_string(&mut svg)
        .ok()?;
    (svg.len() < MASCOT_LIMIT as usize).then_some(svg)
}

pub fn read_teams(root: &Path) -> Vec<TeamInfo> {
    let Some(dir) = root.join("agent-workshop/teams").canonicalize().ok() else {
        return Vec::new();
    };
    let mut paths: Vec<_> = entries(&dir)
        .filter_map(|entry| markdown_in(&dir, &entry.path()))
        .collect();
    paths.sort_unstable();
    let mut teams: Vec<_> = paths
        .into_iter()
        .filter_map(|path| {
            let mut fields = frontmatter(&path)?;
            let name = fields
                .remove("name")
                .or_else(|| path.file_stem()?.to_str().map(str::to_owned))?;
            let title = fields.remove("title").unwrap_or_else(|| name.clone());
            let members = fields
                .remove("members")
                .into_iter()
                .flat_map(|value| value.split(',').map(str::to_owned).collect::<Vec<_>>())
                .map(|member| unquote(member.trim()).trim().to_owned())
                .filter(|member| !member.is_empty())
                .collect();
            Some(TeamInfo {
                name,
                title,
                description: fields.remove("description").unwrap_or_default(),
                lead: fields.remove("lead"),
                members,
                mascot_svg: fields.get("mascot").and_then(|name| mascot(root, name)),
            })
        })
        .collect();
    teams.sort_by(|a, b| {
        a.title
            .to_lowercase()
            .cmp(&b.title.to_lowercase())
            .then_with(|| a.name.cmp(&b.name))
    });
    teams
}

pub fn read(root: &Path, now: SystemTime) -> Vec<AgentInfo> {
    let mut agents = Vec::new();
    for folder in folders(root, now) {
        agents.extend(definitions(&folder).map(|(path, name, mut fields)| {
            let runs_on = runner(&fields);
            AgentInfo {
                name,
                description: fields.remove("description").unwrap_or_default(),
                model: fields.remove("model"),
                tools: fields
                    .get("tools")
                    .into_iter()
                    .flat_map(|tools| tools.split(','))
                    .map(|tool| unquote(tool.trim()))
                    .filter(|tool| !tool.is_empty())
                    .map(str::to_owned)
                    .collect(),
                team: fields.remove("team"),
                runs_on,
                scope: folder.scope.clone(),
                path: path.to_string_lossy().into_owned(),
                mascot_svg: fields.get("mascot").and_then(|name| mascot(root, name)),
                stats: AgentStats::default(),
            }
        }));
    }
    let stats = stats(
        root,
        now,
        agents.iter().map(|agent| agent.name.as_str()).collect(),
    );
    for agent in &mut agents {
        if let Some(total) = stats.get(agent.name.as_str()) {
            agent.stats = AgentStats {
                runs: total.runs,
                avg_tokens: Some((total.tokens / u128::from(total.runs)) as u64),
                last_used: total.latest.map(|at| {
                    DateTime::<Utc>::from(at).to_rfc3339_opts(SecondsFormat::Nanos, true)
                }),
            };
        }
    }
    agents.sort_by(|a, b| {
        a.team
            .cmp(&b.team)
            .then_with(|| a.name.cmp(&b.name))
            .then_with(|| a.path.cmp(&b.path))
    });
    agents
}

#[derive(Default)]
struct RunTotals {
    runs: u32,
    tokens: u128,
    latest: Option<SystemTime>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct RunMeta {
    agent_type: String,
}

fn stats(root: &Path, now: SystemTime, names: BTreeSet<&str>) -> BTreeMap<String, RunTotals> {
    let mut result = BTreeMap::<String, RunTotals>::new();
    if names.is_empty() {
        return result;
    }
    for project in project_dirs(root) {
        for session in
            entries(&project).filter(|entry| entry.file_type().is_ok_and(|kind| kind.is_dir()))
        {
            for entry in entries(&session.path().join("subagents")) {
                let file_name = entry.file_name();
                let Some(stem) = file_name
                    .to_str()
                    .filter(|name| name.starts_with("agent-"))
                    .and_then(|name| name.strip_suffix(".meta.json"))
                else {
                    continue;
                };
                let transcript = entry.path().with_file_name(format!("{stem}.jsonl"));
                let at = modified(&transcript);
                if !at
                    .or_else(|| modified(&entry.path()))
                    .is_some_and(|at| recent(at, now, 30))
                {
                    continue;
                }
                let Ok(meta) = File::open(entry.path())
                    .and_then(|file| Ok(serde_json::from_reader::<_, RunMeta>(file)?))
                else {
                    continue;
                };
                if names.contains(meta.agent_type.as_str()) {
                    let total = result.entry(meta.agent_type).or_default();
                    if total.runs < u32::MAX {
                        total.runs += 1;
                        total.tokens += u128::from(tokens(&transcript));
                    }
                    total.latest = total.latest.max(at);
                }
            }
        }
    }
    result
}

#[derive(Deserialize)]
struct UsageLine {
    #[serde(rename = "type")]
    kind: String,
    message: Option<UsageMessage>,
}

#[derive(Deserialize)]
struct UsageMessage {
    usage: Option<Usage>,
}

#[derive(Deserialize)]
struct Usage {
    input_tokens: Option<u64>,
    cache_creation_input_tokens: Option<u64>,
    cache_read_input_tokens: Option<u64>,
    output_tokens: Option<u64>,
}

fn tokens(path: &Path) -> u64 {
    let Ok(file) = File::open(path) else { return 0 };
    BufReader::new(file)
        .split(b'\n')
        .map_while(Result::ok)
        .filter_map(|line| serde_json::from_slice::<UsageLine>(&line).ok())
        .filter(|line| line.kind == "assistant")
        .filter_map(|line| line.message?.usage)
        .flat_map(|usage| {
            [
                usage.input_tokens,
                usage.cache_creation_input_tokens,
                usage.cache_read_input_tokens,
                usage.output_tokens,
            ]
        })
        .flatten()
        .fold(0, u64::saturating_add)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::Provider;
    use std::{
        fs,
        path::PathBuf,
        time::{Duration, SystemTime},
    };

    struct Fixture(PathBuf);

    impl Fixture {
        fn new(name: &str) -> Self {
            Self(std::env::temp_dir().join(format!("ag-workshop-{}-{name}", std::process::id())))
        }

        fn write(&self, relative: &str, contents: &str) -> PathBuf {
            let path = self.0.join(relative);
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::write(&path, contents).unwrap();
            path
        }
    }

    impl Drop for Fixture {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn reads_frontmatter_mascots_and_defaults() {
        let f = Fixture::new("frontmatter");
        f.write("agents/review.md", "---\nname: 'reviewer'\ndescription: \"Checks: tests\"\nmodel: sonnet\ntools: Read, Grep\nteam: QA\nmascot: owl\nruns-on: codex\n---\nname: ignored");
        f.write("agents/plain.md", "---\ndescription: Simple\n---\n");
        f.write("agent-workshop/mascots/owl.svg", "<svg/>");
        let agents = read(&f.0, SystemTime::now());
        let [plain, reviewer] = agents.as_slice() else {
            panic!("expected two agents")
        };
        assert_eq!(plain.name, "plain");
        assert_eq!(plain.runs_on, Provider::Claude);
        assert!(plain.team.is_none() && plain.mascot_svg.is_none());
        assert_eq!(reviewer.name, "reviewer");
        assert_eq!(reviewer.description, "Checks: tests");
        assert_eq!(reviewer.model.as_deref(), Some("sonnet"));
        assert_eq!(reviewer.tools, ["Read", "Grep"]);
        assert_eq!(reviewer.team.as_deref(), Some("QA"));
        assert_eq!(reviewer.runs_on, Provider::Codex);
        assert_eq!(reviewer.mascot_svg.as_deref(), Some("<svg/>"));
    }

    #[test]
    fn reads_teams_sorted_by_title_with_mascot() {
        let f = Fixture::new("teams");
        f.write("agent-workshop/mascots/owl.svg", "<svg/>");
        f.write(
            "agent-workshop/teams/zeta.md",
            "---\nname: zeta\ntitle: Zebra team\ndescription: Reviews changes\nlead: reviewer\nmembers: reviewer, tester\nmascot: owl\n---\n",
        );
        f.write("agent-workshop/teams/alpha.md", "---\nname: alpha\n---\n");

        let teams = read_teams(&f.0);

        assert_eq!(teams.len(), 2);
        assert_eq!(teams[0].name, "alpha");
        assert_eq!(teams[0].title, "alpha");
        assert_eq!(teams[1].title, "Zebra team");
        assert_eq!(teams[1].description, "Reviews changes");
        assert_eq!(teams[1].lead.as_deref(), Some("reviewer"));
        assert_eq!(teams[1].members, ["reviewer", "tester"]);
        assert_eq!(teams[1].mascot_svg.as_deref(), Some("<svg/>"));
    }

    #[test]
    fn counts_recent_runs_and_sums_assistant_usage() {
        let f = Fixture::new("stats");
        f.write("agents/review.md", "---\nname: reviewer\n---");
        let now = SystemTime::now();
        let usage = r#"{"type":"assistant","message":{"usage":{"input_tokens":10,"cache_creation_input_tokens":20,"cache_read_input_tokens":30,"output_tokens":40}}}"#;
        for (id, name, lines, days) in [
            ("a", "reviewer", 2, 1),
            ("b", "reviewer", 1, 0),
            ("old", "reviewer", 9, 31),
            ("other", "other", 4, 0),
        ] {
            let base = format!("projects/project/session/subagents/agent-{id}");
            for path in [
                f.write(
                    &format!("{base}.meta.json"),
                    &serde_json::json!({"agentType":name}).to_string(),
                ),
                f.write(
                    &format!("{base}.jsonl"),
                    &format!(
                        "{}{{\"type\":\"user\"}}\n{{partial",
                        format!("{usage}\n").repeat(lines)
                    ),
                ),
            ] {
                fs::OpenOptions::new()
                    .write(true)
                    .open(path)
                    .unwrap()
                    .set_modified(now - Duration::from_secs(days * 86400))
                    .unwrap();
            }
        }
        let agent = read(&f.0, now).pop().unwrap();
        assert_eq!(agent.stats.runs, 2);
        assert_eq!(agent.stats.avg_tokens, Some(150));
        let newest = fs::metadata(f.0.join("projects/project/session/subagents/agent-b.jsonl"))
            .unwrap()
            .modified()
            .unwrap();
        assert_eq!(
            chrono::DateTime::parse_from_rfc3339(agent.stats.last_used.as_deref().unwrap())
                .unwrap()
                .with_timezone(&chrono::Utc),
            chrono::DateTime::<chrono::Utc>::from(newest)
        );
    }

    #[test]
    fn checks_paths_against_user_and_recent_start_folders() {
        let f = Fixture::new("paths");
        let user = f.write("agents/user.md", "");
        let project = f.write(
            "workspace/.claude/agents/project.md",
            "---\nname: user\nruns-on: copilot\n---",
        );
        let outside = f.write("agents-other/outside.md", "");
        let later = f.write("later/.claude/agents/later.md", "");
        let old = f.write("old/.claude/agents/old.md", "");
        let wrong_extension = f.write("agents/user.txt", "");
        let transcript = format!(
            "{}\n{}",
            serde_json::json!({"cwd": f.0.join("workspace").canonicalize().unwrap()}),
            serde_json::json!({"cwd": f.0.join("later").canonicalize().unwrap()})
        );
        f.write("projects/p/a.jsonl", &transcript);
        f.write("projects/p/b.jsonl", &transcript);
        let now = SystemTime::now();
        let expired = f.write(
            "projects/p/old.jsonl",
            &serde_json::json!({"cwd": old.parent().unwrap().parent().unwrap().parent().unwrap()})
                .to_string(),
        );
        File::options()
            .write(true)
            .open(expired)
            .unwrap()
            .set_modified(now - Duration::from_secs(8 * DAY))
            .unwrap();
        let agents = read(&f.0, now);
        assert_eq!(agents.len(), 2);
        assert!(agents
            .iter()
            .any(|agent| agent.name == "user" && agent.scope == "workspace"));
        let runners = Runners::read(&f.0, now);
        assert_eq!(
            runners.for_agent(f.0.join("workspace").to_str(), "user"),
            Some(Provider::Copilot)
        );
        assert_eq!(runners.for_agent(None, "user"), Some(Provider::Claude));
        for path in [user, project] {
            assert_eq!(
                checked_path(&f.0, &path, now),
                Some(path.canonicalize().unwrap())
            );
        }
        for path in [
            outside,
            later,
            old,
            wrong_extension,
            f.0.join("agents/../agents-other/outside.md"),
        ] {
            assert!(checked_path(&f.0, &path, now).is_none());
        }
    }
}

