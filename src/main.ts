import "@fontsource-variable/unbounded";
import "@fontsource-variable/manrope";
import "./styles.css";

import { fetchAgents, fetchLogs, fetchPlatform, fetchSnapshot, fitWindow, hideWindow, openWorkshop, refreshNow } from "./api";
import { mascotImg, startWorkshop } from "./workshop";
import { bossCritter, claudeCritter, codexCritter, copilotCritter, fillCritter, whip } from "./critters";
import { duration, folder, projection, since, tokens } from "./format";
import { gauge } from "./gauge";
import type { AgentInfo, CrewMember, LogEntry, Project, Provider, ProviderUsage, Snapshot } from "./types";

const POLL_MS = 20_000;
const NAMES = { claude: "Claude Code", codex: "Codex", copilot: "Copilot" } as const;
const HOT = { claude: 80, codex: 85, copilot: 85 } as const;
const KIND_LABEL = {
  codex: "Codex",
  "codex-sub": "Subagente de Codex",
  "claude-chat": "Chat de Claude",
  "claude-sub": "Subagente",
  copilot: "Copilot",
} as const;

/** Which tool a crew member belongs to. */
const kindProvider = (kind: CrewMember["kind"]): Provider =>
  kind.startsWith("codex") ? "codex" : kind === "copilot" ? "copilot" : "claude";

function critterFor(provider: Provider, opts: { small?: boolean; awake?: boolean } = {}): string {
  if (provider === "codex") return codexCritter(opts);
  if (provider === "copilot") return copilotCritter(opts);
  return claudeCritter(opts);
}

const root = document.getElementById("app")!;
let last: Snapshot | null = null;
// `?compact=1` opens the browser preview already folded (used for README screenshots).
let compact = new URLSearchParams(location.search).has("compact");
if (compact) document.body.classList.add("compact");
let firstPaint = true;

// Which environment tab is open ("all" or an environment id), remembered per viewer.
const ENV_KEY = "agent-gauge.env";
const ALL_TAB_MAX = 4;

// Activity panel ("i") and manual refresh.
let infoOpen = false;
let refreshing = false;
let logs: LogEntry[] = [];
/** True when the latest entry of some source is a warning or an error. */
const hasAlert = () => {
  const seen = new Set<string>();
  return logs.some((e) => {
    if (seen.has(e.source)) return false;
    seen.add(e.source);
    return e.level !== "ok";
  });
};
const LEVEL_LABEL = { ok: "Correcto", warn: "Aviso", error: "Error" } as const;

function clock(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
}

function infoPanel(): string {
  const rows = logs.length
    ? logs
        .map(
          (e) => `<li class="log log-${e.level}">
            <span class="dot-${e.level}" title="${LEVEL_LABEL[e.level]}"></span>
            <span class="log-time">${clock(e.at)}</span>
            <span class="log-body"><b>${esc(e.source)}</b> ${rich(e.message)}${e.count > 1 ? ` <span class="log-count">×${e.count}</span>` : ""}</span>
          </li>`,
        )
        .join("")
    : `<li class="empty">Todavía no hay actividad.</li>`;
  return `<section class="info" aria-label="Actividad">
    <h2 class="projects-head">Actividad <span class="reset">· lo último arriba</span></h2>
    <ul class="logs">${rows}</ul>
    <p class="note">Si algo no se actualiza, aquí ves qué respondió cada servicio. Pulsa ↻ para leerlo todo de nuevo.</p>
  </section>`;
}

async function loadLogs() {
  try {
    logs = await fetchLogs();
  } catch {
    logs = [];
  }
}
let envFilter = (() => {
  try {
    return localStorage.getItem(ENV_KEY) ?? "all";
  } catch {
    return "all";
  }
})();

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Escapes, then turns `command` spans from backend messages into <code>. */
const rich = (s: string) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");

const pct = (n: number | null | undefined) => (n == null ? "–" : String(Math.round(n)));

function ctx(percent: number | null, approx: boolean, provider: Provider): string {
  if (percent == null) return `<span class="ctx">–</span>`;
  const hot = percent >= HOT[provider];
  return `<span class="ctx${hot ? " is-hot" : ""}" title="Contexto usado del chat"><span class="bar"><i style="width:${Math.min(100, percent)}%"></i></span>${approx ? "≈" : ""}${Math.round(percent)} %</span>`;
}

function account(u: ProviderUsage, working: boolean): string {
  const name = NAMES[u.provider];
  const critter = `<div class="critter"><span class="puff"></span>${critterFor(u.provider)}</div>`;
  if (u.status !== "ok" || !u.primary) {
    return `
    <section class="acc acc-${u.provider} is-empty" aria-label="${name}">
      ${critter}
      <div class="meter">${gauge(u.provider, null, null)}
        <div><div class="readout"><span class="num">–</span></div><h2 class="who">${name}</h2></div>
      </div>
      <p class="note reveal-static" style="grid-column:1/-1">${rich(u.message ?? "Sin datos.")}</p>
    </section>`;
  }
  const p = projection(u.primary);
  const reset = u.primary.resetsAt ? Date.parse(u.primary.resetsAt) - Date.now() : null;
  const week = u.secondary?.usedPercent ?? null;
  const pace =
    p == null
      ? ""
      : p.hitsLimitIn != null
        ? `<p class="kv warn"><span>A este ritmo</span><span>límite en ${duration(p.hitsLimitIn)}</span></p>`
        : `<p class="kv"><span>A este ritmo</span><span>${Math.round(p.atReset)} % al renovar</span></p>`;
  return `
  <section class="acc acc-${u.provider}${working ? " is-working" : ""}" data-provider="${u.provider}" tabindex="0"
           aria-label="${name}: ${pct(u.primary.usedPercent)} % de la sesión de 5 horas">
    ${critter}
    <div class="meter">
      ${gauge(u.provider, u.primary.usedPercent, p?.atReset ?? null)}
      <div>
        <div class="readout"><span class="num">${pct(u.primary.usedPercent)}</span><span class="unit">%</span><span class="used-label">usado</span></div>
        <h2 class="who">${name}${u.plan ? `<span class="plan">${esc(u.plan)}</span>` : ""}</h2>
        <p class="reset">${reset != null ? `se renueva en ${duration(reset)}` : "sesión de 5 h"}</p>
      </div>
    </div>
    <div class="reveal"><div>
      ${u.primary.usedPercent != null ? `<p class="kv"><span>Te queda en esta sesión</span><span>${100 - Math.round(u.primary.usedPercent)} %</span></p>` : ""}
      ${week != null ? `<p class="kv"><span>Semana (usado)</span><span>${pct(week)} %</span></p><div class="bar"><i style="width:${Math.min(100, week)}%"></i></div>` : ""}
      ${pace}
      ${u.tokens5h ? `<p class="kv"><span>Tokens en 5 h</span><span>${tokens(u.tokens5h)}</span></p>` : ""}
    </div></div>
  </section>`;
}

/** Installed agents by name, so subagents can wear their agent's mascot. */
let agentsByName = new Map<string, AgentInfo>();

function mate(m: CrewMember): string {
  const small = m.kind === "codex-sub" || m.kind === "claude-sub";
  const agent = m.agentType ? agentsByName.get(m.agentType) : undefined;
  const art = agent?.mascotSvg
    ? mascotImg(agent.mascotSvg, small ? 22 : 26, m.runsOn)
    : critterFor(kindProvider(m.kind), { small, awake: !m.asleep });
  const state = m.asleep ? " is-asleep" : m.working ? "" : " is-idle";
  const tool = m.runsOn;
  const tip = `<span class="tip" role="tooltip">${critterFor(tool, { small: true })}<span>${esc(m.name)} <small>· usa ${NAMES[tool]}</small></span></span>`;
  return `<span class="mate${state}" aria-label="${esc(m.name)}, usa ${NAMES[tool]}">${tip}<span class="sweat"></span>${m.asleep ? `<span class="zzz">z</span>` : ""}${art}</span>`;
}

function whoRow(provider: Provider, name: string, label: string, working: boolean, right: string): string {
  return `<div class="who-row"><span class="dot dot-${provider}${working ? " is-busy" : ""}"></span>
    <span class="name">${esc(name)} <span class="reset">· ${label}</span></span><span>${right}</span></div>`;
}

function project(p: Project, envName?: string): string {
  const boss = p.boss;
  const crew = p.crew.map(mate).join("");
  const more = p.moreCrew > 0 ? `<span class="crew-more">+${p.moreCrew}</span>` : "";
  const waiting =
    boss && !p.working && !p.asleep && !p.crew.length ? `<span class="waiting">esperando tu respuesta</span>` : "";
  const list = [
    boss ? whoRow(boss.provider, boss.title, "jefe", boss.working, boss.contextPercent == null ? "–" : `${Math.round(boss.contextPercent)} %`) : "",
    ...p.crew.map((m) =>
      whoRow(
        kindProvider(m.kind),
        m.name,
        KIND_LABEL[m.kind],
        m.working,
        m.contextPercent != null ? `${Math.round(m.contextPercent)} %` : m.working ? "trabajando" : m.asleep ? "dormido" : "en espera",
      ),
    ),
  ].join("");
  return `
  <section class="proj${p.working ? " is-working" : ""}${p.asleep ? " is-asleep" : ""}${boss ? "" : " no-boss"}" tabindex="0" title="${esc(p.cwd ?? "")}">
    <div class="proj-head"><span class="proj-name">${esc(p.name || folder(p.cwd))}${envName ? `<span class="env-tag">${esc(envName)}</span>` : ""}</span>
      ${boss ? ctx(boss.contextPercent, boss.contextApprox, boss.provider) : ""}</div>
    <div class="stage">
      ${boss ? `<div class="boss">${p.asleep ? `<span class="zzz">z</span>` : ""}${boss.provider === "claude" ? bossCritter(!p.asleep) : critterFor(boss.provider, { awake: !p.asleep })}${whip()}</div>` : ""}
      <div class="crew">${crew}${more}${waiting}</div>
    </div>
    <div class="reveal"><div>${list}</div></div>
  </section>`;
}

/** Which tools have something working right now (drives the walking critters). */
function workingTools(s: Snapshot): Record<Provider, boolean> {
  const out = { claude: false, codex: false, copilot: false };
  for (const p of s.projects) {
    if (p.boss?.working) out[p.boss.provider] = true;
    for (const m of p.crew) if (m.working) out[kindProvider(m.kind)] = true;
  }
  return out;
}

/** Tabs to filter projects by where they run. Hidden when there is only one place. */
function tabs(s: Snapshot): string {
  const envs = s.environments.filter((e) => s.projects.some((p) => p.envId === e.id));
  if (envs.length < 2) return "";
  if (envFilter !== "all" && !envs.some((e) => e.id === envFilter)) envFilter = "all";
  const tab = (id: string, label: string, n: number) =>
    `<button type="button" class="tab${envFilter === id ? " is-on" : ""}" data-env="${esc(id)}" aria-pressed="${envFilter === id}">${esc(label)}<small>${n}</small></button>`;
  return `<div class="tabs" role="group" aria-label="Entorno">${tab("all", "Todos", s.projects.length)}${envs
    .map((e) => tab(e.id, e.name, s.projects.filter((p) => p.envId === e.id).length))
    .join("")}</div>`;
}

function projectsFor(s: Snapshot): string {
  const list = envFilter === "all" ? s.projects : s.projects.filter((p) => p.envId === envFilter);
  if (!list.length) return `<p class="empty">Nada en las últimas 24 horas.</p>`;
  const multi = new Set(s.projects.map((p) => p.envId)).size > 1;
  const envName = (p: Project) =>
    envFilter === "all" && multi ? s.environments.find((e) => e.id === p.envId)?.name : undefined;
  // "Todos" stays short: awake projects first, the rest live in their own tab.
  const shown =
    envFilter === "all"
      ? [...list].sort((a, b) => Number(a.asleep) - Number(b.asleep)).slice(0, ALL_TAB_MAX)
      : list;
  const hidden = list.length - shown.length;
  return (
    shown.map((p) => project(p, envName(p))).join("") +
    (hidden > 0 ? `<p class="more-projects">${hidden} más dormidos: elige un entorno arriba para verlos.</p>` : "")
  );
}

function render(s: Snapshot, prev: Snapshot | null) {
  const pill = (u: ProviderUsage) =>
    `<span class="pill-item pill-${u.provider}" title="${NAMES[u.provider]}: queda ${u.primary?.usedPercent == null ? "–" : 100 - Math.round(u.primary.usedPercent)} %">${fillCritter(u.provider, u.primary?.usedPercent ?? null)}<span>${pct(u.primary?.usedPercent)}<small>%</small></span></span>`;
  const busy = workingTools(s);

  root.innerHTML = `
  <header class="bar-top" data-tauri-drag-region>
    <span class="updated" data-tauri-drag-region>Actualizado ${since(s.takenAt)}</span>
    <span class="pill" data-tauri-drag-region>${pill(s.claude)}${pill(s.codex)}${pill(s.copilot)}</span>
    <span class="controls${hasAlert() ? " has-alert" : ""}">
      <button type="button" data-act="workshop" aria-label="Abrir Agent Workshop" title="Agent Workshop">
        <svg viewBox="0 0 16 16"><rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="9" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="2.5" y="9" width="4.5" height="4.5" rx="1"/><rect x="9" y="9" width="4.5" height="4.5" rx="1"/></svg>
      </button>
      <button type="button" data-act="refresh" class="${refreshing ? "is-spinning" : ""}" aria-label="Actualizar ahora" title="Actualizar ahora">
        <svg viewBox="0 0 16 16"><path d="M13 8a5 5 0 1 1-1.5-3.55M13 3v3h-3"/></svg>
      </button>
      <button type="button" data-act="info" class="${infoOpen ? "is-on" : ""}${hasAlert() ? " is-alert" : ""}" aria-label="Actividad y errores" title="Actividad y errores" aria-pressed="${infoOpen}">
        <svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/><path d="M8 7.2v3.6M8 5.1v.1"/></svg>
      </button>
      <button type="button" data-act="compact" aria-label="${compact ? "Expandir" : "Compactar"}" title="${compact ? "Expandir" : "Compactar"}">
        <svg viewBox="0 0 16 16"><path d="${compact ? "M4 6l4 4 4-4" : "M4 10l4-4 4 4"}"/></svg>
      </button>
      <button type="button" data-act="hide" aria-label="Ocultar (vuelve desde la barra de menús)" title="Ocultar">
        <svg viewBox="0 0 16 16"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>
      </button>
    </span>
  </header>
  ${infoOpen ? infoPanel() : `<div class="accounts">${account(s.claude, busy.claude)}${account(s.codex, busy.codex)}${account(s.copilot, busy.copilot)}</div>`}
  ${
    infoOpen
      ? ""
      : `<section class="projects" aria-label="Proyectos activos">
    <h2 class="projects-head">Proyectos</h2>
    ${tabs(s)}
    ${projectsFor(s)}
  </section>`
  }`;

  // Live usage: when a percentage rose since the last reading, bump it and float "+N %".
  for (const u of [s.claude, s.codex, s.copilot]) {
    const before = prev?.[u.provider].primary?.usedPercent;
    const now = u.primary?.usedPercent;
    if (before == null || now == null || Math.round(now) <= Math.round(before)) continue;
    const el = root.querySelector<HTMLElement>(`.acc-${u.provider}`);
    el?.querySelector(".num")?.classList.add("bump");
    const puff = el?.querySelector<HTMLElement>(".puff");
    if (puff) {
      puff.textContent = `+${Math.round(now) - Math.round(before)} %`;
      puff.classList.add("go");
    }
  }

  if (firstPaint) {
    root.classList.add("intro");
    // Let the arcs sweep in once, then stop animating between polls.
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add("intro-go")));
    setTimeout(() => root.classList.remove("intro", "intro-go"), 1600);
    firstPaint = false;
  }
}

async function loadAgents() {
  try {
    agentsByName = new Map((await fetchAgents()).map((a) => [a.name, a]));
    if (last) render(last, null);
  } catch {
    /* mascots fall back to each tool's critter */
  }
}

// The same page draws either the widget or the wide Agent Workshop window.
if (new URLSearchParams(location.search).get("view") === "workshop") {
  void startWorkshop(root);
} else {
  startWidget();
}

function startWidget() {
void loadAgents();
setInterval(() => void loadAgents(), 5 * 60_000);
root.addEventListener("click", async (e) => {
  const tabBtn = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-env]");
  if (tabBtn) {
    envFilter = tabBtn.dataset.env ?? "all";
    try {
      localStorage.setItem(ENV_KEY, envFilter);
    } catch {
      /* private mode: the choice just lasts for this session */
    }
    if (last) render(last, null);
    return;
  }
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-act]");
  if (!btn) return;
  if (btn.dataset.act === "hide") return hideWindow();
  if (btn.dataset.act === "workshop") return openWorkshop();
  if (btn.dataset.act === "info") {
    infoOpen = !infoOpen;
    if (infoOpen) await loadLogs();
    if (last) render(last, null);
    return;
  }
  if (btn.dataset.act === "refresh") {
    if (refreshing) return;
    refreshing = true;
    if (last) render(last, null);
    try {
      await refreshNow();
      await tick();
    } finally {
      refreshing = false;
      await loadLogs();
      if (last) render(last, null);
    }
    return;
  }
  compact = !compact;
  document.body.classList.toggle("compact", compact);
  if (last) render(last, null);
});

// The window hugs the panel: whatever the content needs, never a scrollbar.
new ResizeObserver(() => fitWindow(root.offsetWidth, root.offsetHeight)).observe(root);

async function tick() {
  try {
    const next = await fetchSnapshot();
    await loadLogs();
    render(next, last);
    last = next;
  } catch (err) {
    root.innerHTML = `<p class="fatal">No se pudo leer el uso: ${esc(String(err))}. Se reintentará en 20 s.</p>`;
  }
}

fetchPlatform().then((p) => {
  document.body.dataset.os = p.os;
  document.body.classList.toggle("native-blur", p.nativeBlur);
});
// Focus decides how solid the glass is (see `.has-focus` in styles.css).
const setFocus = () => document.body.classList.toggle("has-focus", document.hasFocus());
window.addEventListener("focus", setFocus);
window.addEventListener("blur", setFocus);
setFocus();
tick();
setInterval(tick, POLL_MS);

// Instant sync: the backend watches the CLIs' folders and says when something changed.
let ticking = false;
let again = false;
async function tickNow() {
  if (ticking) {
    again = true;
    return;
  }
  ticking = true;
  try {
    await tick();
  } finally {
    ticking = false;
    if (again) {
      again = false;
      void tickNow();
    }
  }
}
if ("__TAURI_INTERNALS__" in window) {
  void import("@tauri-apps/api/event").then(({ listen }) => listen("activity-changed", () => void tickNow()));
}
// Countdowns and "updated" text without re-reading data.
setInterval(() => last && !document.hidden && render(last, null), 30_000);
}
