# Agent Gauge v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the process list with live Claude/Codex chats (with running subagents and a context-saturation meter), let the widget refresh the Claude OAuth token itself, and restyle the widget as lighter frosted glass with clean corners.

**Architecture:** Two new Rust readers (`chats_claude.rs`, `chats_codex.rs`) scan the local transcript folders and return `Chat` values; `chats.rs` merges and trims them; `lib.rs` puts them in `Snapshot.chats` instead of `processes` (`procs.rs` and `sysinfo` go away). `claude.rs` gains a token refresh step before the usage call. The frontend renders the new list and the new glass.

**Tech Stack:** Tauri 2, Rust (serde_json, reqwest, chrono), TypeScript without framework, Vite.

**Spec:** `docs/superpowers/specs/2026-11-25-agent-gauge-v2-design.md`

## Global Constraints

- UI copy in Spanish, sentence case, errors say what to do.
- Never print, log or send the OAuth token anywhere except Anthropic (`platform.claude.com/v1/oauth/token`, `api.anthropic.com/api/oauth/usage`).
- Never read or show conversation text: from transcripts read only metadata (title, cwd, model, usage numbers, timestamps).
- Formats are internal and change: every field optional, a bad line is skipped, never panic.
- `src-tauri/src/model.rs` and `src/types.ts` change together.
- Thresholds: active = transcript modified ≤ 600 s ago; working = ≤ 20 s; max 5 chats, max 3 subagents per chat; red at ≥ 80 % (Claude) / ≥ 85 % (Codex).
- Done means: `npm run build`, `cargo clippy --all-targets -- -D warnings`, `cargo test` (in `src-tauri/`) all pass.
- Git identity is not configured on this machine: commit with `git -c user.name="mmarc" -c user.email="mmarchrovira@gmail.com" commit …` and end messages with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

- A transcript of hundreds of MB must not stall the poll: only the last 64 KB is read (test in Task 2).
- A transcript caught mid-write ends in a half line: that line is skipped, the chat still shows (test in Task 2).
- A brand-new chat with no assistant turn yet: shows with `contextPercent: null`, not dropped (test in Task 2).
- A Codex subagent whose parent session is not active: still listed, as its own row titled with its nickname (test in Task 3).
- Writing refreshed credentials must keep every other key (`mcpOAuth`, `scopes`, …) byte-for-byte equivalent in value (test in Task 5).

---

### Task 1: Shared types for chats

**Files:**
- Modify: `src-tauri/src/model.rs` (replace `AgentProcess`, change `Snapshot`)
- Modify: `src/types.ts` (mirror)
- Modify: `src/mock.ts` (sample chats)
- Modify: `src-tauri/src/lib.rs` (temporarily return `chats: vec![]`; keep building)

**Interfaces:**
- Produces (Rust, `#[serde(rename_all = "camelCase")]`, all `Clone, Debug, Serialize`):
  ```rust
  pub struct Subagent { pub id: String, pub name: String, pub kind: Option<String>,
                        pub last_activity: String /* RFC 3339 */, pub working: bool }
  pub struct Chat { pub id: String, pub provider: Provider, pub title: String,
                    pub cwd: Option<String>, pub last_activity: String, pub working: bool,
                    pub from_claude: bool, pub context_percent: Option<f64>,
                    pub context_approx: bool, pub subagents: Vec<Subagent>,
                    pub more_subagents: u32 }
  pub struct Snapshot { pub claude: ProviderUsage, pub codex: ProviderUsage,
                        pub chats: Vec<Chat>, pub taken_at: String }
  ```
- Produces (TS): `Subagent`, `Chat` with the same camelCase fields; `Snapshot.chats: Chat[]`; `AgentProcess` removed.

- [ ] **Step 1:** Edit `model.rs` and `types.ts` as above. In `lib.rs::snapshot`, set `chats: vec![]` and stop calling `procs` (leave `procs.rs` in place until Task 4).
- [ ] **Step 2:** Update `mock.ts`: default demo has 3 chats — Claude "Contexto de la herramienta" (cwd `…\claudecode-codex-widgetUsage`, working, 68 %, one subagent `{name: "Read graphify docs", kind: "web-fetch", working: true}`), Codex "graphify" (`fromClaude: true`, 91 %), Claude "landing" (not working, 23 %). `?demo=empty` has `chats: []`.
- [ ] **Step 3:** Make `src/main.ts` compile against the new type with the smallest change: render `s.chats.length` in the existing heading and drop the `proc()` rows (Task 6 redoes this section).
- [ ] **Step 4:** Run `npm run build` and `cargo clippy --all-targets -- -D warnings` in `src-tauri/`. Expected: both pass (clippy may flag `procs` as dead code: add `#[allow(dead_code)]` on the `mod procs;` line for now).
- [ ] **Step 5:** Commit `feat: chat types replace process list`.

### Task 2: Claude chats reader

**Files:**
- Create: `src-tauri/src/chats_claude.rs` (with `#[cfg(test)] mod tests`)
- Create: `src-tauri/src/tail.rs`
- Modify: `src-tauri/src/lib.rs` (`mod chats_claude; mod tail;`)

**Interfaces:**
- Consumes: `Chat`, `Subagent`, `Provider` (Task 1).
- Produces:
  - `tail::read_tail(path: &Path, max_bytes: u64) -> String` — last `max_bytes` of the file, lossy UTF-8, first (possibly partial) line dropped when the read did not start at byte 0.
  - `tail::modified_secs_ago(path: &Path, now: SystemTime) -> Option<u64>`
  - `chats_claude::read(root: &Path, now: SystemTime) -> Vec<Chat>` where `root` is the Claude config dir (`~/.claude`). Returns every active chat with all its running subagents; sorting and trimming happen in Task 4.
  - `chats_claude::context_window(model: &str) -> (u64, bool)` — `(tokens, approx)`.
  - Shared constants in `tail.rs`: `pub const ACTIVE_SECS: u64 = 600; pub const WORKING_SECS: u64 = 20; pub const TAIL_BYTES: u64 = 64 * 1024;`

Rules (from spec §2): chats are `root/projects/*/<id>.jsonl`; `id` = file stem. Title = `customTitle` of the last `{"type":"custom-title"}` line in the tail, else the last path component of `cwd`, else the project folder name. `cwd` = `cwd` field of the last line that has one. Context = last line with `type == "assistant"` and `message.usage`: `input_tokens + cache_creation_input_tokens + cache_read_input_tokens`, divided by `context_window(message.model)`; if tokens exceed the window, use 1 000 000 and set `context_approx = true`. Subagents: `root/projects/*/<id>/subagents/agent-<aid>.jsonl` with sibling `agent-<aid>.meta.json`; running = `finished != true` and jsonl modified ≤ `ACTIVE_SECS`; `name` = meta `description` (fallback `agentType`, then `aid`), `kind` = meta `agentType`, `working` = jsonl modified ≤ `WORKING_SECS`. `context_window`: model starting with `claude-` → `(200_000, false)`; anything else → `(200_000, true)`.

- [ ] **Step 1: Write failing tests** in `chats_claude.rs` using a temp dir (`std::env::temp_dir().join(format!("ag-claude-{}-{}", std::process::id(), name))`) and `std::fs::File::set_modified` to age files:
  - `active_chat_with_title_cwd_and_context`: one jsonl with a `user` line (`cwd`), an `assistant` line `{"type":"assistant","cwd":"C:\\x\\proj","message":{"model":"claude-opus-5-5","usage":{"input_tokens":4,"cache_creation_input_tokens":96,"cache_read_input_tokens":99900,"output_tokens":10}}}`, then `{"type":"custom-title","customTitle":"Mi chat"}` → one chat, `title == "Mi chat"`, `cwd == Some("C:\\x\\proj")`, `context_percent == Some(50.0)`, `!context_approx`, `working == true`, `provider == Claude`.
  - `old_chat_is_not_listed`: same file aged 601 s → empty vec.
  - `new_chat_without_assistant_turn`: only a `user` line → listed, `context_percent == None`, title = `"proj"`.
  - `half_written_last_line_is_skipped`: valid assistant line followed by `{"type":"assist` (no newline) → listed with the valid line's context.
  - `over_window_switches_to_1m`: usage summing 400 000 → `context_percent == Some(40.0)`, `context_approx == true`.
  - `running_and_finished_subagents`: two subagents, meta `{"agentType":"Explore","description":"Buscar tests","finished":false}` and `{"agentType":"web-fetch","finished":true}` → exactly one `Subagent { name: "Buscar tests", kind: Some("Explore"), .. }`.
  - `read_tail_only_reads_the_end` (in `tail.rs`): 1 MB file of `x\n` lines ending in `LAST\n`, `read_tail(p, 64)` has length ≤ 64 and ends with `"LAST\n"` and does not start mid-line.
- [ ] **Step 2:** Run `cargo test chats_claude tail`. Expected: FAIL (functions missing).
- [ ] **Step 3:** Implement `tail.rs` and `chats_claude.rs` per the rules above. Parse lines with `serde_json::from_str::<Value>` and `continue` on error. Never keep message text.
- [ ] **Step 4:** Run `cargo test chats_claude tail`. Expected: all PASS. Then `cargo clippy --all-targets -- -D warnings`.
- [ ] **Step 5:** Commit `feat: read active Claude chats, subagents and context from transcripts`.

### Task 3: Codex chats reader

**Files:**
- Create: `src-tauri/src/chats_codex.rs` (with tests)
- Modify: `src-tauri/src/lib.rs` (`mod chats_codex;`)

**Interfaces:**
- Consumes: `tail::{read_tail, modified_secs_ago, ACTIVE_SECS, WORKING_SECS, TAIL_BYTES}` (Task 2), `Chat`, `Subagent` (Task 1), `codex::home()` (existing).
- Produces: `chats_codex::read(home: &Path, now: SystemTime) -> Vec<Chat>`.

Rules (spec §2): scan `home/sessions/YYYY/MM/DD/*.jsonl` of the 2 newest day folders (ignore `.zst`); keep files modified ≤ `ACTIVE_SECS`. First line is `session_meta`: `payload.id` (session id), `payload.cwd`, `payload.originator`, and for subagents `payload.source.subagent.thread_spawn.{parent_thread_id, agent_nickname}`. Read the first line with a `BufReader` (one line only) and the tail with `read_tail`. Context = last `event_msg` with `payload.type == "token_count"`: `payload.info.last_token_usage.input_tokens / payload.info.model_context_window * 100`. Title = `thread_name` from `home/session_index.jsonl` (map `id → thread_name`, last wins) keyed by `payload.id`; if absent, the last path component of `cwd`. `from_claude = originator == "Claude Code"`. Subagent sessions attach to the chat whose `id == parent_thread_id` if that chat is active; otherwise they become their own `Chat` with `title = agent_nickname` (fallback "Subagente"). `Subagent.name = agent_nickname`, `kind = None`, `working` from its own mtime.

- [ ] **Step 1: Write failing tests** (temp `CODEX_HOME`-style dir passed as `home`):
  - `chat_from_claude_with_context`: meta line `{"type":"session_meta","payload":{"id":"P1","cwd":"C:\\Users\\me\\Code","originator":"Claude Code"}}` + `{"type":"event_msg","payload":{"type":"token_count","info":{"last_token_usage":{"input_tokens":237500},"model_context_window":475000}}}` + index line `{"id":"P1","thread_name":"graphify"}` → one chat, `title == "graphify"`, `from_claude`, `context_percent == Some(50.0)`, provider Codex.
  - `subagent_attaches_to_active_parent`: P1 as above plus session S1 with `payload.source.subagent.thread_spawn = {"parent_thread_id":"P1","agent_nickname":"Pauli"}` → one chat with `subagents[0].name == "Pauli"`.
  - `orphan_subagent_is_its_own_row`: only S1 active (P1 file aged 601 s) → one chat titled `"Pauli"`.
  - `compressed_and_old_sessions_ignored`: a `.jsonl.zst` file and an aged `.jsonl` → empty vec.
- [ ] **Step 2:** `cargo test chats_codex` → FAIL.
- [ ] **Step 3:** Implement `chats_codex::read`.
- [ ] **Step 4:** `cargo test chats_codex` → PASS; clippy clean.
- [ ] **Step 5:** Commit `feat: read active Codex chats and subagents from session logs`.

### Task 4: Merge, trim and wire chats into the snapshot

**Files:**
- Create: `src-tauri/src/chats.rs` (with tests)
- Modify: `src-tauri/src/lib.rs` (`Sources` drops `procs`; `snapshot` fills `chats`)
- Delete: `src-tauri/src/procs.rs`; remove `sysinfo` from `Cargo.toml`

**Interfaces:**
- Consumes: `chats_claude::read`, `chats_codex::read`, `claude::config_dir()`, `codex::home()`.
- Produces:
  - `chats::select(all: Vec<Chat>) -> Vec<Chat>` — sort by `last_activity` desc; take 5; if both providers have chats and one provider is missing from the top 5, replace the 5th with that provider's most recent chat; for each chat sort subagents by `last_activity` desc, keep 3, set `more_subagents` to the rest.
  - `chats::read_all(now: SystemTime) -> Vec<Chat>` — both readers (missing dirs → empty) then `select`.

- [ ] **Step 1: Write failing tests**: `keeps_five_most_recent`, `guarantees_one_codex_chat` (6 Claude chats newer than 1 Codex → result has 5 with the Codex one in it), `trims_subagents_to_three` (5 subagents → 3 kept, `more_subagents == 2`).
- [ ] **Step 2:** `cargo test chats::` → FAIL.
- [ ] **Step 3:** Implement `chats.rs`; in `lib.rs::snapshot` run `chats::read_all` inside `tauri::async_runtime::spawn_blocking` next to `codex::read`. Delete `procs.rs`, its `mod`, and the `sysinfo` dependency.
- [ ] **Step 4:** `cargo test` (all) → PASS; clippy clean; `npm run build` passes.
- [ ] **Step 5:** Commit `feat: show active chats instead of processes`.

### Task 5: Claude token refresh

**Files:**
- Modify: `src-tauri/src/claude.rs`
- Modify: `AGENTS.md` (rule "No guardes, refresques ni reescribas el token" → new rule from spec §3), `README.md` (data-sources table and the "nunca renueva" sentence)

**Interfaces:**
- Produces (private to `claude.rs`, tested in its `mod tests`):
  - `const TOKEN_URL: &str = "https://platform.claude.com/v1/oauth/token";`
  - `const CLIENT_ID: &str = "9d1c250a-e61b-44d9-88ed-5944d1962f5e";`
  - `#[derive(Deserialize)] struct RefreshResponse { access_token: String, refresh_token: Option<String>, expires_in: i64, refresh_token_expires_in: Option<i64> }`
  - `fn needs_refresh(expires_at_ms: Option<i64>, now_ms: i64) -> bool` — true when `expires_at_ms < now_ms + 300_000`; `None` → false.
  - `fn apply_refresh(creds: &mut serde_json::Value, r: &RefreshResponse, now_ms: i64)` — sets `claudeAiOauth.accessToken`, `.refreshToken` (if `Some`), `.expiresAt = now_ms + expires_in*1000`, `.refreshTokenExpiresAt = now_ms + refresh_token_expires_in*1000` (if `Some`); touches nothing else.
  - `fn write_atomic(path: &Path, value: &serde_json::Value) -> std::io::Result<()>` — write `path.with_extension("json.tmp-agent-gauge")`, then `fs::rename` over `path`.
  - `ClaudeSource` gains `last_refresh_attempt: Option<Instant>`; refresh at most once per 300 s.

Flow in `fetch_remote` (non-macOS only, `#[cfg(not(target_os = "macos"))]`): read the credentials file as `Value` (re-read every call); if `needs_refresh` and the 300 s guard allows → POST JSON `{grant_type:"refresh_token", refresh_token, client_id: CLIENT_ID, scope: scopes.join(" ")}` → on 200 `apply_refresh` + `write_atomic`, then call usage with the new token. If the usage call returns 401 with a token that was not expired, try the same refresh once. Refresh failure message: `"Tu sesión de Claude caducó del todo. Abre Claude Code y vuelve a iniciar sesión."`. macOS keeps today's read-only behaviour and message.

- [ ] **Step 1: Write failing tests**: `needs_refresh_window` (expired → true; expires in 4 min → true; in 10 min → false; `None` → false); `apply_refresh_keeps_other_keys` (input `{"claudeAiOauth":{"accessToken":"a","refreshToken":"r","expiresAt":1,"scopes":["user:inference"],"subscriptionType":"pro"},"mcpOAuth":{"x":{"k":1}}}`, response `{access_token:"A2", refresh_token:Some("R2"), expires_in:3600, refresh_token_expires_in:Some(86400)}`, `now_ms = 1_000` → tokens become `A2`/`R2`, `expiresAt == 3_601_000`, `refreshTokenExpiresAt == 86_401_000`, `scopes`, `subscriptionType` and `mcpOAuth` unchanged); `write_atomic_replaces_file` (temp file, write, read back equals value, no `.tmp-agent-gauge` left).
- [ ] **Step 2:** `cargo test claude::` → FAIL.
- [ ] **Step 3:** Implement the functions and the flow. Never format the token into any error or log string.
- [ ] **Step 4:** `cargo test` → PASS; clippy clean.
- [ ] **Step 5:** Update `AGENTS.md` and `README.md` text. Commit `feat: refresh the Claude OAuth token when it expires`.

### Task 6: New glass, corners and chat list (Claude does this one — visual work)

**Files:**
- Modify: `src/styles.css`, `src/main.ts`, `src/gauge.ts`, `src/format.ts`
- Modify: `src-tauri/src/lib.rs` (Windows corner preference), `src-tauri/Cargo.toml` (`[target.'cfg(windows)'.dependencies] windows-sys = { version = "0.59", features = ["Win32_Foundation", "Win32_Graphics_Dwm"] }`)

**Interfaces:**
- Consumes: `Chat`, `Subagent` (Task 1), `platformInfo.os` (existing `body[data-os]`).
- Produces: `format.ts` → `contextLevel(c: Chat): "ok" | "hot"` (hot at ≥ 80 Claude / ≥ 85 Codex).

- [ ] **Step 1:** CSS tokens: `--glass-native: rgba(18, 22, 36, 0.22)`; `--radius: 22px` with `body[data-os="windows"] { --radius: 8px; }`; ink gets `text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35)`; rim and grain softer. Match the approved mockup `.superpowers/brainstorm/*/content/estilo-cristal.html`, card A.
- [ ] **Step 2:** `gauge.ts`: thinner arc (stroke ≈ 5 px in a 140 viewBox), ticks only at 0/50/100.
- [ ] **Step 3:** `main.ts`: section "Chats activos" with one row per chat (dot in provider colour, pulsing when `working`; title; cwd folder in faint text; "· desde Claude" when `fromClaude`; context bar + "%" with "≈" prefix when `contextApprox`, red when `contextLevel == "hot"`, "–" when null), subagent rows indented with "↳", "+N más" line when `moreSubagents > 0`, empty state "Ningún chat activo ahora mismo." Remove the `.proc*` CSS.
- [ ] **Step 4:** `lib.rs::apply_glass` on Windows also calls `DwmSetWindowAttribute(hwnd, DWMWA_WINDOW_CORNER_PREFERENCE, &DWMWCP_ROUND, 4)` (hwnd from `window.hwnd()`).
- [ ] **Step 5:** Verify: `npm run build`, clippy, tests; then in `npm run app:dev` capture the window (scratchpad `shot.ps1`) over a light and a dark background: no square corner, background visible through, text readable, a live chat of this session listed with its context %.
- [ ] **Step 6:** Commit `feat: lighter glass, clean corners and active chats list`.

---

## Addendum: projects, critters and live usage (spec §5)

Task 6 above is superseded by Task 8. Tasks 1–5 are done (commit 721654b).

### Task 7: Group chats into projects (Codex)

**Files:**
- Modify: `src-tauri/src/model.rs`, `src/types.ts`, `src/mock.ts`
- Modify: `src-tauri/src/chats.rs` (replace `select` with `group`; keep readers untouched)
- Modify: `src-tauri/src/lib.rs` (`Snapshot.projects`)
- Modify: `src/main.ts` only as much as needed to compile (render `s.projects.length`; Task 8 redoes the section)

**Interfaces:**
- Consumes: `chats_claude::read`, `chats_codex::read` (unchanged; they return every active `Chat` with all subagents, untrimmed).
- Produces (Rust, camelCase serde):
  ```rust
  #[serde(rename_all = "kebab-case")]
  pub enum CrewKind { Codex, CodexSub, ClaudeChat, ClaudeSub }
  pub struct CrewMember { pub id: String, pub kind: CrewKind, pub name: String,
                          pub working: bool, pub context_percent: Option<f64>,
                          pub last_activity: String }
  pub struct Project { pub id: String /* normalized cwd or "sin-carpeta" */,
                       pub name: String /* last folder of cwd */,
                       pub cwd: Option<String>, pub last_activity: String,
                       pub working: bool /* boss or any crew working */,
                       pub boss: Option<Chat> /* subagents emptied: they move to crew */,
                       pub crew: Vec<CrewMember>, pub more_crew: u32 }
  pub struct Snapshot { pub claude, pub codex, pub projects: Vec<Project>, pub taken_at }
  ```
  `Chat` and `Subagent` stay as they are (the boss is a `Chat`). TS mirrors with `CrewKind = "codex" | "codex-sub" | "claude-chat" | "claude-sub"`.
- `chats::normalize_cwd(cwd: &str) -> String` — trim trailing `\` and `/`; lowercase on Windows (`cfg!(windows)`).
- `chats::group(all: Vec<Chat>) -> Vec<Project>`; `chats::read_all(now) -> Vec<Project>`.
- Constants: `MAX_PROJECTS = 4`, `MAX_CREW = 8`.

Rules: group by `normalize_cwd(cwd)` (chats without cwd go to one `"sin-carpeta"` project named "Sin carpeta"). Boss = most recent Claude chat in the group. Crew = other Claude chats (`ClaudeChat`, name = title), boss subagents (`ClaudeSub`, name = subagent name), Codex chats (`Codex`, name = title) and Codex subagents (`CodexSub`, name = nickname; `context_percent: None`). Crew sorted working-first then `last_activity` desc, truncated to `MAX_CREW` with `more_crew`. Projects sorted by `last_activity` desc (max of members), truncated to `MAX_PROJECTS`.

- [ ] **Step 1: Failing tests** in `chats.rs`: `groups_by_folder_ignoring_case_and_trailing_slash` (Claude chat cwd `C:\Code\App\` + Codex chat cwd `c:\code\app` → 1 project, boss is the Claude chat, crew has 1 `Codex`; on non-Windows use the same case to keep the test portable: build the second path with `if cfg!(windows) { "c:\code\app" } else { "C:\Code\App" }`); `boss_subagents_become_crew` (boss with 2 subagents → `boss.subagents` empty, crew has 2 `ClaudeSub`); `codex_only_project_has_no_boss`; `crew_is_working_first_and_capped` (10 members, 2 working and oldest → those 2 first, len 8, `more_crew == 2`); `keeps_four_most_recent_projects`.
- [ ] **Step 2:** `cargo test chats::` → FAIL.
- [ ] **Step 3:** Implement; update model/types/mock (mock: project "claudecode-codex-widgetUsage" with working boss at 68 %, crew 3 working Codex "Pauli/Erdos/Newton", 1 idle Codex "graphify", 1 working ClaudeSub "Buscar tests"; second project "landing-web" with idle boss at 91 % and no crew; `?demo=empty` → `projects: []`).
- [ ] **Step 4:** `cargo test`, `cargo clippy --all-targets -- -D warnings`, `npm run build` → all pass.
- [ ] **Step 5:** Commit `feat: group active chats into projects with boss and crew`.

### Task 8: Critters, account rows, projects and live usage (Claude — visual)

**Files:** `src/main.ts`, `src/styles.css`, `src/gauge.ts`, new `src/critters.ts`, `src-tauri/src/lib.rs` + `Cargo.toml` (Windows `DWMWA_WINDOW_CORNER_PREFERENCE = DWMWCP_ROUND`).

- [ ] Port `bichitos.html` (account rows with critter, small arc, hover details, "+N %" puff when `usedPercent` rises between snapshots) and `proyectos.html` (project cards, whip animation, crew, hover list) into the real UI using the existing tokens. Critter SVGs live in `critters.ts` (`claudeCritter(size)`, `codexCritter(size)`, `whip()`).
- [ ] Compact pill keeps working; `prefers-reduced-motion` stops all animation.
- [ ] Verify in `npm run app:dev` with screenshots over light and dark wallpaper; commit `feat: critters, projects view and live usage`.

### Task 9: Environments, 24 h window and sleeping agents (Codex)

Spec §6. Backend only; Task 10 (Claude) does the UI.

**Model (`model.rs` + `src/types.ts`, camelCase):**
- `pub enum EnvKind { Local, Ssh }` (serde lowercase); `pub struct Environment { pub id: String, pub name: String, pub kind: EnvKind }`. Local env: `id = "local"`, `name = "Este PC"`. SSH env: `id = format!("ssh:{host}")`.
- `Chat` gains `pub env_id: String` and `pub asleep: bool`. `Subagent` gains `pub asleep: bool`. `CrewMember` gains `pub asleep: bool`. `Project` gains `pub env_id: String` and `pub asleep: bool` (true when no boss/crew member is awake).
- `Snapshot` gains `pub environments: Vec<Environment>` (Local first, then SSH envs that have at least one project).

**Windows (`tail.rs`):** keep `WORKING_SECS = 20`; rename `ACTIVE_SECS` to `AWAKE_SECS = 600`; add `LIST_SECS = 86_400`. `activity()` returns `(last_activity, working, asleep)` and lists anything modified ≤ `LIST_SECS`; `asleep = age > AWAKE_SECS`.

**Claude (`chats_claude.rs`):** list chats ≤ 24 h. Subagents: include finished ones too (≤ 24 h); `asleep = finished == true || age > AWAKE_SECS`; `working` only if not finished and ≤ 20 s. `env_id`: `"local"`, except chats under a project folder named `ssh-<cliSessionId>` → `chats_remote::host_for_cli_session(&cli_id)` gives the host → `ssh:{host}`.

**Codex local (`chats_codex.rs`):** same 24 h window and `asleep`; `env_id = "local"`; scan the 2 newest day folders as before (enough for 24 h).

**Remote (`chats_remote.rs`, `remote_codex.sh`):**
- Script: `-mmin -1440` instead of `-10`; print `H\t$(hostname)` once at the top (before any `F`).
- `parse` returns `(Option<String> /* hostname */, Vec<Chat>)`; chats get `env_id = ssh:{host}` and `asleep`.
- Targets: SSH desktop chats with `lastActivityAt` within 24 h (not 10 min).
- `pub fn host_for_cli_session(cli_session_id: &str) -> Option<String>` from the session files (`cliSessionId` → `sshConfig.sshHost`), cached for the process lifetime with a 60 s refresh.
- `pub fn environments() -> Vec<Environment>`: names from the cached hostname; fallback: the `Host` alias in `~/.ssh/config` whose `HostName`+`User` match `user@hostname`; fallback: the host string.

**Grouping (`chats.rs`):** key = `(env_id, normalize_cwd(cwd))`; `adopt_nested` only within the same env. Boss = most recent Claude chat (asleep or not). Crew order: working, then awake, then asleep, then recency. `MAX_PROJECTS` becomes per env: 5. `read_all` returns `(Vec<Environment>, Vec<Project>)`; `lib.rs` fills `Snapshot.environments`.

**Mock (`src/mock.ts`):** environments `Este PC` and `beelink`; one sleeping project on beelink with a sleeping boss and 2 sleeping Codex.

**Tests (failing first):** `activity` classifies 10 s / 5 min / 2 h / 25 h as working / awake / asleep / none; finished Claude subagent within 24 h is listed asleep; remote `parse` reads `H` and sets `env_id`; grouping keeps same folder on two envs as two projects; `adopt_nested` does not cross envs; per-env cap of 5; ssh config alias fallback naming.

Done when `cargo test`, `cargo clippy --all-targets -- -D warnings` and `npm run build` pass. Do not touch `src/styles.css`, `src/main.ts` beyond compiling, `src/critters.ts`.

### Task 11: Activity log and manual refresh (Codex: backend; Claude: UI)

Why: the user wants to trust the numbers. A refresh button forces a new reading; an "i" panel shows what each source did and why something failed.

**Backend (Codex):**
- New `src-tauri/src/activity.rs`: a global ring buffer (max 80) of
  ```rust
  #[derive(Clone, Serialize)] #[serde(rename_all = "camelCase")]
  pub struct LogEntry { pub at: String /* RFC 3339 */, pub source: String, pub level: LogLevel, pub message: String, pub count: u32 }
  #[derive(Clone, Copy, Serialize, PartialEq)] #[serde(rename_all = "lowercase")]
  pub enum LogLevel { Ok, Warn, Error }
  pub fn record(source: &str, level: LogLevel, message: impl Into<String>)
  pub fn entries() -> Vec<LogEntry> // newest first
  ```
  If the newest entry of that `source` has the same `level` and `message`, update its `at` and `count += 1` instead of adding a row (so a poll every minute does not flood it).
- Sources and what to record (Spanish, sentence case, no tokens, no conversation text, no e-mail):
  - `"Claude"` (claude.rs): each remote attempt → Ok "Uso leído: {p} % (5 h), {w} % (semana)"; 429 → Warn "Anthropic limita las consultas (429). Próximo intento en {n} min"; other errors → Error with the user-facing message; token refresh → Ok "Login renovado" / Error "No se pudo renovar el login".
  - `"Codex"` (codex_live.rs): Ok "Uso leído: {p} % (5 h), {w} % (semana)"; HTTP error → Error "OpenAI respondió {status}"; no auth file → Warn "No hay login de Codex (`codex login`)"; network → Error "Sin conexión con OpenAI".
  - `"Nube"` (cloud_claude.rs): Ok "{n} sesiones en la nube"; 429 → Warn; errors → Error.
  - `"SSH {host}"` (chats_remote.rs): Ok "{n} sesiones de Codex en {hostname}"; failure → Error "No se pudo entrar por SSH. ¿Está autorizada tu clave?"; timeout → Error "El servidor no respondió en 8 s".
  - `"App"`: Ok "Widget iniciado" at startup; Ok "Actualización manual" on refresh.
- Manual refresh: Tauri command `refresh()` (async). It records "Actualización manual" and makes the next `snapshot` skip every cache **except** active 429 backoffs (Claude usage, Nube): Claude `next_attempt = None` unless backing off; `CodexLive` drops its cached reading; `CloudClaude` `next_attempt = None` unless backing off; `chats_remote` clears its host cache. Expose `pub fn force_next(&mut self)` on each source.
- Tauri command `logs() -> Vec<LogEntry>`. Register both commands in `invoke_handler`.
- Tests: dedupe (same message twice → one row, count 2; different → two rows); ring buffer caps at 80; `force_next` does not clear an active 429 backoff for Claude.

**Frontend (Claude):** `src/types.ts` `LogEntry`; `src/api.ts` `refreshNow()` and `fetchLogs()` (browser mock returns samples); header buttons ↻ and i; the i panel.


### Task 12: Copilot account + chats, and instant sync (Codex: backend; Claude: UI)

Spec section 7.

**Model:** `Provider::Copilot` (serde "copilot"); `Snapshot` gains `pub copilot: ProviderUsage`; `CrewKind::Copilot` ("copilot"). Mirror in `src/types.ts` (Provider `"copilot"`, CrewKind `"copilot"`, `Snapshot.copilot`). Mock: Copilot 12 % used, plan "free", resets 2027-01-01; one Copilot crew member in the first project.

**`copilot.rs` (usage):** `pub struct CopilotSource` like `CodexLive` (60 s cache, 429 backoff 2 to 15 min, `force_next()`, activity log source `"Copilot"` with "Uso leído: {n} de {total} créditos"). Windows: login from `~/.copilot/config.json` (strip `//` comment lines before parsing; `lastLoggedInUser.login`), token via `CredReadW(TargetName = "https://github.com:{login}.copilot-cli", CRED_TYPE_GENERIC)` decoded as UTF-16LE (windows-sys feature `Win32_Security_Credentials`). `GET https://api.github.com/copilot_internal/user` with headers Authorization `token {t}`, the app's existing generic user agent, Accept `application/json`. Map `quota_snapshots.chat`: primary `LimitWindow { used_percent: credits_used / entitlement * 100, resets_at: quota_reset_date_utc, window_minutes: 43_200 }`, secondary None, `plan` = "free" when `access_type_sku` contains "free", else `copilot_plan`. `tokens_5h` None. Non-Windows: Unavailable "De momento solo en Windows.". No login: Unavailable "Inicia sesión en Copilot CLI (`copilot`, luego `/login`).". Pure `fn parse_usage(body: &Value) -> Option<(LimitWindow, Option<String>)>` with a test using the real shape: `{"access_type_sku":"free_limited_copilot","copilot_plan":"individual","quota_reset_date_utc":"2027-01-01T00:00:00.000Z","quota_snapshots":{"chat":{"credits_used":24,"entitlement":200,"remaining":176}}}` gives 12.0 %.

**`chats_copilot.rs`:** `pub fn read(home: &Path, now: SystemTime) -> Vec<Chat>` from `home/session-state/*/workspace.yaml` (parse the simple `key: value` lines; no YAML crate needed): id, `cwd`; activity = newest mtime of any file in the session dir (24 h window, same working/awake/asleep rules); `working` also true when `home/open-sessions-state.json[id].working == true`. Title = folder name of cwd. `env_id = "local"`, `context_percent = None`. Tests with synthetic dirs. Wire into `chats::read_all`; in grouping Copilot chats become `CrewKind::Copilot` crew, or the boss when the folder has no Claude chat (keep provider on the boss Chat so the UI can draw the right critter).

**`watcher.rs` (instant sync):** crate `notify` (v6+, with `notify-debouncer-mini` or a manual 250 ms debounce). Start in `setup`: watch the existing ones of `claude::config_dir()/projects` (recursive), `codex::home()/sessions` (recursive), `~/.copilot/session-state` (recursive) and `~/.copilot` (non-recursive, for `open-sessions-state.json`). On any event (debounced 250 ms) `app.emit("activity-changed", ())`. Missing folders are skipped quietly; log "Vigilando N carpetas" once (source "App").

**Commands:** none new; `snapshot` returns `copilot`; `refresh` also forces Copilot.

Tests: parse_usage; Copilot chats (working flag from open-sessions-state, 24 h window); grouping with a Copilot-only folder (Copilot boss) and a mixed folder (Copilot crew). `cargo test`, `cargo clippy --all-targets -- -D warnings` must pass. Do not touch `src/` except `src/types.ts` and `src/mock.ts`.


### Task 13: Agent Workshop viewer (Codex: backend; Claude: UI)

The Agent Workshop is a separate repo (github.com/MartinMarch/Agent-Workshop) whose installer copies agent `.md` files to `~/.claude/agents/` and mascot SVGs to `~/.claude/agent-workshop/mascots/`. The widget only **views** them.

**Agents (`agents.rs`):**
- `#[derive(Clone, Serialize)] #[serde(rename_all = "camelCase")] pub struct AgentInfo { pub name: String, pub description: String, pub model: Option<String>, pub tools: Vec<String>, pub team: Option<String>, pub runs_on: Provider /* "runs-on" frontmatter: codex|copilot, else Claude */, pub scope: String /* "Usuario" or the project folder name */, pub path: String, pub mascot_svg: Option<String>, pub stats: AgentStats }`
- `pub struct AgentStats { pub runs: u32, pub avg_tokens: Option<u64>, pub last_used: Option<String> }`
- Sources: `claude::config_dir()/agents/*.md` (scope "Usuario"), plus `<cwd>/.claude/agents/*.md` for the start cwd of every Claude transcript modified in the last 7 days (scope = folder name of cwd; dedupe by path).
- Frontmatter: the block between the first two `---` lines; simple `key: value` lines (strip quotes; `tools` is comma separated). Name falls back to the file stem.
- Mascot: `claude::config_dir()/agent-workshop/mascots/<mascot>.svg` if `mascot:` is set and the file is under 64 KB; else None.
- Stats (last 30 days): every `projects/*/<session>/subagents/agent-*.meta.json` whose `agentType` equals the agent name. A run = one such subagent; its tokens = sum over its `.jsonl` assistant lines of `input_tokens + cache_creation_input_tokens + cache_read_input_tokens + output_tokens`. `avg_tokens` = mean over runs; `last_used` = newest jsonl mtime (RFC 3339).
- Tauri command `agents() -> Vec<AgentInfo>`, sorted by team then name.

**Open an agent file:** Tauri command `open_agent(path: String) -> Result<(), String>`. Only allowed if `path` is a `.md` inside one of the agent folders found above (canonicalize and check the prefix). Open with VS Code when `code` is on PATH (Windows: `cmd /C code <path>` with CREATE_NO_WINDOW), otherwise the system default (Windows `cmd /C start "" <path>`, macOS `open`, Linux `xdg-open`). Log to activity source "Workshop".

**Workshop window:** Tauri command `open_workshop()` creates (or focuses) a WebviewWindow labelled `workshop`, url `index.html?view=workshop`, title "Agent Workshop", 960x560, resizable, decorated, not transparent, not always-on-top. Add `"workshop"` to the windows list in `capabilities/default.json`.

**Crew mascots and tool:** `CrewMember` gains `pub agent_type: Option<String>` (Claude subagents: `agentType` from meta; others None) and `pub runs_on: Provider` (Claude subagents: the matching agent's `runs-on` if an installed agent has that name, else Claude; Codex kinds: Codex; Copilot: Copilot; Claude chats: Claude).

Mirror all new types in `src/types.ts`; mock: three AgentInfo samples (one per team, one with runsOn "codex") with tiny inline SVG mascots, and agentType/runsOn on mock crew members. Tests: frontmatter parsing (with and without team/mascot/runs-on), stats from synthetic subagent files, `open_agent` refuses a path outside the agent folders, crew `runs_on` mapping. `cargo test`, `cargo clippy --all-targets -- -D warnings` must pass. Do not edit `src/main.ts`, `src/styles.css`, `src/critters.ts`, `src/api.ts`.


### Task 14: Workshop teams and glass window (Codex: backend; designer agent: UI)

**Teams (`agents.rs`):** `TeamInfo { name, title, description, lead: Option<String>, members: Vec<String>, mascot_svg: Option<String> }` (camelCase; already mirrored in `src/types.ts`, do not edit TS). Read `claude::config_dir()/agent-workshop/teams/*.md`: frontmatter `name`, `title` (fallback name), `description`, `lead`, `members` (comma separated), `mascot` (SVG from `agent-workshop/mascots/<mascot>.svg`, same 64 KB rule). Command `teams() -> Vec<TeamInfo>` sorted by title. Test with a synthetic team file.

**Glass Workshop window (`lib.rs` `open_workshop`):** build it like the main widget: `.transparent(true)`, `.decorations(false)`, `.shadow(true)`, `theme(Some(tauri::Theme::Dark))`, inner size 1040x620, min size 760x460, resizable, not always-on-top; after building, apply the same glass as the main window (`apply_glass`, which on Windows also rounds corners and keeps the acrylic active when unfocused). The frontend draws its own title bar.

**Capabilities:** the `workshop` window also needs `core:window:allow-minimize`, `core:window:allow-close` and `core:window:allow-start-dragging` (add the two new ones to `capabilities/default.json`).

Must pass: `cargo test`, `cargo clippy --all-targets -- -D warnings`. Do not edit anything under `src/`.
