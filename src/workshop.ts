// Agent Workshop: the wide window listing installed Claude Code agents by
// team, with their mascot, model, where they run and what they cost.
import { fetchAgents, openAgent } from "./api";
import { claudeCritter, codexCritter, copilotCritter } from "./critters";
import { tokens } from "./format";
import type { AgentInfo, Provider } from "./types";

const TOOL_NAME: Record<Provider, string> = { claude: "Claude", codex: "Codex", copilot: "Copilot" };
const TEAM_KEY = "agent-gauge.workshop-team";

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

function toolBadge(p: Provider): string {
  const art = p === "codex" ? codexCritter({ small: true }) : p === "copilot" ? copilotCritter({ small: true }) : claudeCritter({ small: true });
  return `<span class="ws-tool ws-tool-${p}" title="Trabaja con ${TOOL_NAME[p]}">${art}${TOOL_NAME[p]}</span>`;
}

function ago(iso: string | null): string {
  if (!iso) return "sin usar";
  const days = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);
  if (days <= 0) return "hoy";
  if (days === 1) return "ayer";
  return `hace ${days} días`;
}

function row(a: AgentInfo): string {
  const s = a.stats;
  return `<li class="ws-agent">
    ${mascotImg(a.mascotSvg, 56, a.runsOn)}
    <div class="ws-main">
      <div class="ws-title"><b>${esc(a.name)}</b>${a.team ? `<span class="ws-team">${esc(a.team)}</span>` : ""}<span class="ws-scope">${esc(a.scope)}</span></div>
      <p class="ws-desc">${esc(a.description)}</p>
    </div>
    <div class="ws-meta">
      <span class="ws-model">${esc(a.model ?? "heredado")}</span>
      ${toolBadge(a.runsOn)}
    </div>
    <div class="ws-stats">
      <b>${s.runs}</b><span>${s.runs === 1 ? "uso" : "usos"} · 30 d</span>
      <b>${s.avgTokens != null ? tokens(s.avgTokens) : "–"}</b><span>tokens / uso</span>
      <small>${ago(s.lastUsed)}</small>
    </div>
    <button type="button" class="ws-open" data-path="${esc(a.path)}" title="${esc(a.path)}">Abrir .md</button>
  </li>`;
}

export async function startWorkshop(root: HTMLElement): Promise<void> {
  document.body.classList.add("workshop");
  document.title = "Agent Workshop";
  let team = (() => {
    try {
      return localStorage.getItem(TEAM_KEY) ?? "all";
    } catch {
      return "all";
    }
  })();
  let agents: AgentInfo[] = [];

  const render = () => {
    const teams = [...new Set(agents.map((a) => a.team ?? "sin equipo"))].sort();
    if (team !== "all" && !teams.includes(team)) team = "all";
    const shown = team === "all" ? agents : agents.filter((a) => (a.team ?? "sin equipo") === team);
    const tab = (id: string, label: string, n: number) =>
      `<button type="button" class="tab${team === id ? " is-on" : ""}" data-team="${esc(id)}" aria-pressed="${team === id}">${esc(label)}<small>${n}</small></button>`;
    root.innerHTML = `
      <header class="ws-head">
        <h1>Agent Workshop</h1>
        <div class="tabs" role="group" aria-label="Equipo">${tab("all", "Todos", agents.length)}${teams
          .map((t) => tab(t, t, agents.filter((a) => (a.team ?? "sin equipo") === t).length))
          .join("")}</div>
        <button type="button" class="ws-reload" data-act="reload" title="Volver a leer los agentes">↻</button>
      </header>
      ${
        shown.length
          ? `<ul class="ws-list">${shown.map(row).join("")}</ul>`
          : `<div class="ws-empty"><p>No hay agentes instalados todavía.</p>
             <p>Instala la biblioteca <b>Agent Workshop</b> (github.com/MartinMarch/Agent-Workshop) o crea agentes con <code>/agents</code> en Claude Code. Aparecerán aquí.</p></div>`
      }`;
  };

  const load = async () => {
    try {
      agents = await fetchAgents();
    } catch (err) {
      agents = [];
      root.innerHTML = `<p class="fatal">No se pudieron leer los agentes: ${esc(String(err))}</p>`;
      return;
    }
    render();
  };

  root.addEventListener("click", async (e) => {
    const el = e.target as HTMLElement;
    const tabBtn = el.closest<HTMLButtonElement>("button[data-team]");
    if (tabBtn) {
      team = tabBtn.dataset.team ?? "all";
      try {
        localStorage.setItem(TEAM_KEY, team);
      } catch {
        /* the choice lasts for this window only */
      }
      render();
      return;
    }
    const open = el.closest<HTMLButtonElement>("button.ws-open");
    if (open?.dataset.path) {
      await openAgent(open.dataset.path).catch(() => undefined);
      return;
    }
    if (el.closest("button[data-act='reload']")) await load();
  });

  await load();
}
