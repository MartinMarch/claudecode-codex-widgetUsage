// Agent Workshop: the wide window listing installed Claude Code agents by
// team, with their mascot, model, where they run and what they cost.
// The window is frameless glass, so the page draws its own title bar.
import "./workshop.css";
import { closeWindow, fetchAgents, fetchPlatform, fetchTeams, minimizeWindow, openAgent } from "./api";
import { claudeCritter, codexCritter, copilotCritter } from "./critters";
import { tokens } from "./format";
import type { AgentInfo, Provider, TeamInfo } from "./types";

const TOOL_NAME: Record<Provider, string> = { claude: "Claude", codex: "Codex", copilot: "Copilot" };
const TEAM_KEY = "agent-gauge.workshop-team";
const ALL = "all";
const NONE = "__none";

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Agent mascots are local SVG files; an <img> never runs anything inside them. */
export function mascotImg(svg: string | null, size: number, fallback: Provider): string {
  if (!svg) {
    const art = fallback === "codex" ? codexCritter() : fallback === "copilot" ? copilotCritter() : claudeCritter();
    return `<span class="ws-mascot ws-mascot-fallback" style="width:${size}px;height:${size}px">${art}</span>`;
  }
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return `<img class="ws-mascot" src="${src}" width="${size}" height="${size}" alt="">`;
}

const ICON = {
  mark: `<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="9" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="2.5" y="9" width="4.5" height="4.5" rx="1"/><rect x="9" y="9" width="4.5" height="4.5" rx="1"/></svg>`,
  reload: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.5-3.55M13 3v3h-3"/></svg>`,
  min: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8.5h8"/></svg>`,
  close: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>`,
  open: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 3h3.5v3.5M13 3L7.5 8.5M11.5 9.5v2.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5.5a1 1 0 0 1 1-1h2.5"/></svg>`,
  chevron: `<svg class="ws-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4l4 4-4 4"/></svg>`,
};

function critterFor(p: Provider, small = false): string {
  if (p === "codex") return codexCritter({ small });
  if (p === "copilot") return copilotCritter({ small });
  return claudeCritter({ small });
}

function ago(iso: string | null): string {
  if (!iso) return "sin usar";
  const days = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);
  if (days <= 0) return "hoy";
  if (days === 1) return "ayer";
  return `hace ${days} días`;
}

const modelLabel = (m: string | null) => (m ? m.charAt(0).toUpperCase() + m.slice(1) : "Heredado");
const fileName = (path: string, name: string) => path.split(/[\\/]/).pop() || `${name}.md`;
const teamOf = (a: AgentInfo) => a.team ?? NONE;

function agentRow(a: AgentInfo, isLead: boolean): string {
  const s = a.stats;
  const file = fileName(a.path, a.name);
  const avg = s.avgTokens != null ? tokens(s.avgTokens) : "–";
  const when = ago(s.lastUsed);
  const label = `${a.name}, ${modelLabel(a.model)} en ${TOOL_NAME[a.runsOn]}, ${s.runs} ${s.runs === 1 ? "uso" : "usos"} en 30 días, último uso ${when}. Abrir ${file}`;
  return `<li><button type="button" class="ws-agent" data-path="${esc(a.path)}" aria-label="${esc(label)}">
    <span class="ws-avatar">${mascotImg(a.mascotSvg, 48, a.runsOn)}</span>
    <span class="ws-id">
      <span class="ws-name"><b>${esc(a.name)}</b>${isLead ? `<span class="ws-lead">líder</span>` : ""}<span class="ws-scope">${esc(a.scope)}</span></span>
      <span class="ws-desc">${esc(a.description)}</span>
    </span>
    <span class="ws-meta">
      <span class="ws-model${a.model ? "" : " is-inherited"}"${a.model ? "" : ` title="Usa el modelo de la sesión"`}>${esc(modelLabel(a.model))}</span>
      <span class="ws-tool ws-tool-${a.runsOn}" title="Se ejecuta con ${TOOL_NAME[a.runsOn]}">${critterFor(a.runsOn, true)}${TOOL_NAME[a.runsOn]}</span>
    </span>
    <span class="ws-stat${s.runs ? "" : " is-quiet"}"><b>${s.runs}</b><small>${s.runs === 1 ? "uso" : "usos"} · 30 d</small></span>
    <span class="ws-stat${s.avgTokens != null ? "" : " is-quiet"}"><b>${avg}</b><small>tokens / uso</small></span>
    <span class="ws-stat ws-when${s.lastUsed ? "" : " is-quiet"}"><b>${when}</b><small>último uso</small></span>
    <span class="ws-open" title="Abrir ${esc(a.path)}"><span>Abrir</span>${ICON.open}</span>
  </button></li>`;
}

function readTeam(): string {
  try {
    return localStorage.getItem(TEAM_KEY) ?? ALL;
  } catch {
    return ALL;
  }
}

export async function startWorkshop(root: HTMLElement): Promise<void> {
  const body = document.body;
  body.classList.add("workshop");
  document.title = "Agent Workshop";
  // The list re-renders as a whole; announcing all of it would be noise.
  root.removeAttribute("aria-live");

  // Same glass as the widget: native blur underneath when the OS has it.
  void fetchPlatform()
    .then((p) => {
      body.dataset.os = p.os;
      body.classList.toggle("native-blur", p.nativeBlur);
    })
    .catch(() => undefined);
  const setFocus = () => body.classList.toggle("has-focus", document.hasFocus());
  window.addEventListener("focus", setFocus);
  window.addEventListener("blur", setFocus);
  setFocus();

  let team = readTeam();
  let agents: AgentInfo[] = [];
  let teams: TeamInfo[] = [];
  let state: "loading" | "ready" | "error" = "loading";
  let error = "";
  let loading = false;

  root.innerHTML = `
    <header class="ws-bar" data-tauri-drag-region>
      <span class="ws-mark" data-tauri-drag-region>${ICON.mark}</span>
      <h1 data-tauri-drag-region>Agent Workshop</h1>
      <span class="ws-count" data-tauri-drag-region></span>
      <span class="controls ws-controls">
        <button type="button" data-act="reload" aria-label="Recargar agentes" title="Recargar agentes">${ICON.reload}</button>
        <span class="ws-sep" aria-hidden="true"></span>
        <button type="button" data-act="min" aria-label="Minimizar" title="Minimizar">${ICON.min}</button>
        <button type="button" data-act="close" class="is-close" aria-label="Cerrar" title="Cerrar">${ICON.close}</button>
      </span>
    </header>
    <nav class="ws-filters" role="group" aria-label="Filtrar por equipo" hidden></nav>
    <div class="ws-scroll"><div class="ws-content"></div></div>`;

  const filtersEl = root.querySelector<HTMLElement>(".ws-filters")!;
  const contentEl = root.querySelector<HTMLElement>(".ws-content")!;
  const scrollEl = root.querySelector<HTMLElement>(".ws-scroll")!;
  const countEl = root.querySelector<HTMLElement>(".ws-count")!;
  const reloadBtn = root.querySelector<HTMLButtonElement>("button[data-act='reload']")!;

  const teamInfo = (id: string) => teams.find((t) => t.name === id);
  const teamLabel = (id: string) => (id === NONE ? "Sin equipo" : teamInfo(id)?.title ?? id);
  const leadOf = (a: AgentInfo) => a.team != null && teamInfo(a.team)?.lead === a.name;

  /** Library teams first (in their order), then other team names, then agents without a team. */
  const teamOrder = (): string[] => {
    const present = new Set(agents.map(teamOf));
    const known = teams.map((t) => t.name).filter((n) => present.has(n));
    const rest = [...present].filter((n) => n !== NONE && !known.includes(n)).sort();
    return [...known, ...rest, ...(present.has(NONE) ? [NONE] : [])];
  };

  /** A team's agents in workflow order (the team file's member list). */
  const membersOf = (id: string): AgentInfo[] => {
    const order = teamInfo(id)?.members ?? [];
    const rank = (a: AgentInfo) => {
      const i = order.indexOf(a.name);
      return i < 0 ? order.length : i;
    };
    return agents.filter((a) => teamOf(a) === id).sort((x, y) => rank(x) - rank(y));
  };

  const list = (items: AgentInfo[]) => `<ul class="ws-list">${items.map((a) => agentRow(a, leadOf(a))).join("")}</ul>`;

  const chip = (id: string, label: string, n: number, badge = "") =>
    `<button type="button" class="ws-chip${team === id ? " is-on" : ""}" data-team="${esc(id)}" aria-pressed="${team === id}">${badge}<span>${esc(label)}</span><small>${n}</small></button>`;

  const stage = (id: string): string => {
    if (id === NONE) {
      return `<section class="ws-stage no-badge" aria-labelledby="ws-stage-title">
        <div class="ws-stage-text"><h2 id="ws-stage-title">Sin equipo</h2><p>Agentes sueltos que no pertenecen a ningún equipo.</p></div>
      </section>`;
    }
    const info = teamInfo(id);
    const byName = new Map(agents.map((a) => [a.name, a]));
    const names = info?.members.length ? info.members : membersOf(id).map((a) => a.name);
    const crew = names
      .map((n) => {
        const a = byName.get(n);
        const isLead = info?.lead === n;
        return `<li class="ws-mate${isLead ? " is-lead" : ""}${a ? "" : " is-missing"}"${a ? "" : ` title="No está instalado"`}>
          <span class="ws-mate-art">${mascotImg(a?.mascotSvg ?? null, 32, a?.runsOn ?? "claude")}</span>
          <span class="ws-mate-text"><b>${esc(n)}</b>${isLead ? `<small class="ws-lead">líder</small>` : a ? "" : `<small>no instalado</small>`}</span>
        </li>`;
      })
      .join("");
    return `<section class="ws-stage${info?.mascotSvg ? "" : " no-badge"}" aria-labelledby="ws-stage-title">
      ${info?.mascotSvg ? `<span class="ws-badge">${mascotImg(info.mascotSvg, 64, "claude")}</span>` : ""}
      <div class="ws-stage-text">
        <h2 id="ws-stage-title">${esc(teamLabel(id))}</h2>
        ${info?.description ? `<p>${esc(info.description)}</p>` : ""}
      </div>
      ${crew ? `<ol class="ws-crew" aria-label="Orden de trabajo">${crew}</ol>` : ""}
    </section>`;
  };

  const group = (id: string): string => {
    const info = id === NONE ? undefined : teamInfo(id);
    const members = membersOf(id);
    const badge = info?.mascotSvg ? mascotImg(info.mascotSvg, 20, "claude") : "";
    return `<section class="ws-group" aria-label="${esc(teamLabel(id))}">
      <h2><button type="button" class="ws-group-head" data-team="${esc(id)}" title="Ver el equipo">
        ${badge}<span class="ws-group-title">${esc(teamLabel(id))}</span><small>${members.length}</small>
        <span class="ws-group-desc">${info?.description ? esc(info.description) : ""}</span>${ICON.chevron}
      </button></h2>
      ${list(members)}
    </section>`;
  };

  const notice = (cls: string, art: string, title: string, text: string, action: string) =>
    `<div class="ws-notice ${cls}">${art}<h2>${title}</h2><p>${text}</p>${action}</div>`;

  const render = () => {
    const order = teamOrder();
    if (state === "ready" && team !== ALL && !order.includes(team)) team = ALL;

    countEl.textContent = state === "ready" ? `${agents.length} ${agents.length === 1 ? "agente" : "agentes"}` : "";

    const showFilters = state === "ready" && agents.length > 0;
    filtersEl.hidden = !showFilters;
    if (showFilters) {
      const x = filtersEl.scrollLeft;
      filtersEl.innerHTML =
        chip(ALL, "Todos", agents.length) +
        order
          .map((id) => {
            const svg = id === NONE ? null : teamInfo(id)?.mascotSvg ?? null;
            return chip(id, teamLabel(id), agents.filter((a) => teamOf(a) === id).length, svg ? mascotImg(svg, 16, "claude") : "");
          })
          .join("");
      filtersEl.scrollLeft = x;
    }

    if (state === "loading") {
      contentEl.innerHTML = `<p class="ws-loading">Leyendo los agentes…</p>`;
    } else if (state === "error") {
      contentEl.innerHTML = notice(
        "is-error",
        claudeCritter({ awake: false }),
        "No se pudieron leer los agentes",
        `${esc(error)}. Comprueba que la carpeta <code>~/.claude/agents</code> existe y vuelve a intentarlo.`,
        `<button type="button" class="ws-ghost" data-act="reload">Reintentar</button>`,
      );
    } else if (!agents.length) {
      contentEl.innerHTML = notice(
        "",
        claudeCritter({ awake: false }),
        "Todavía no hay agentes",
        `Crea uno con <code>/agents</code> en Claude Code o instala la biblioteca <b>Agent Workshop</b>. Después, recarga esta ventana.`,
        `<button type="button" class="ws-ghost" data-act="reload">Recargar</button>`,
      );
    } else if (team === ALL) {
      contentEl.innerHTML = order.map(group).join("");
    } else {
      contentEl.innerHTML = stage(team) + list(membersOf(team));
    }
  };

  const select = (id: string) => {
    team = id;
    try {
      localStorage.setItem(TEAM_KEY, team);
    } catch {
      /* the choice lasts for this window only */
    }
    render();
    scrollEl.scrollTop = 0;
    filtersEl.querySelector<HTMLButtonElement>(`button[data-team="${CSS.escape(id)}"]`)?.focus();
  };

  const load = async () => {
    if (loading) return;
    loading = true;
    reloadBtn.classList.add("is-spinning");
    if (state !== "ready") {
      state = "loading";
      render();
    }
    try {
      const [a, t] = await Promise.all([fetchAgents(), fetchTeams().catch(() => [] as TeamInfo[])]);
      agents = a;
      teams = t;
      state = "ready";
    } catch (err) {
      agents = [];
      error = String(err);
      state = "error";
    } finally {
      loading = false;
      reloadBtn.classList.remove("is-spinning");
    }
    render();
  };

  root.addEventListener("click", (e) => {
    const el = e.target as HTMLElement;
    const act = el.closest<HTMLElement>("[data-act]")?.dataset.act;
    if (act === "reload") return void load();
    if (act === "min") return void minimizeWindow().catch(() => undefined);
    if (act === "close") return void closeWindow().catch(() => undefined);
    const pick = el.closest<HTMLElement>("[data-team]");
    if (pick) return select(pick.dataset.team ?? ALL);
    const agent = el.closest<HTMLElement>(".ws-agent");
    if (agent?.dataset.path) {
      void openAgent(agent.dataset.path).catch((err) => {
        // Say why, instead of failing silently.
        const msg = typeof err === "string" ? err : "No se pudo abrir el archivo.";
        const toast = document.createElement("div");
        toast.className = "ws-toast";
        toast.setAttribute("role", "alert");
        toast.textContent = msg;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 5000);
      });
    }
  });

  await load();
}
