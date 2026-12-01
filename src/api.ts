import type { AgentInfo, LogEntry, PlatformInfo, Snapshot, TeamInfo } from "./types";
import { mockSnapshot } from "./mock";

export const inTauri = "__TAURI_INTERNALS__" in window;

export async function fetchSnapshot(): Promise<Snapshot> {
  if (!inTauri) return mockSnapshot();
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<Snapshot>("snapshot");
}

export async function fetchPlatform(): Promise<PlatformInfo> {
  if (!inTauri) return { os: "browser", nativeBlur: false };
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<PlatformInfo>("platform_info");
}

let lastSize = { w: 0, h: 0 };
/**
 * Resizes the window to the panel. When the width changes (compact mode is
 * wider) the right edge stays put, so the widget never slides off-screen.
 */
export async function fitWindow(width: number, height: number): Promise<void> {
  const w = Math.ceil(width);
  const h = Math.ceil(height);
  if (!inTauri || h === 0 || (w === lastSize.w && h === lastSize.h)) return;
  const { getCurrentWindow, LogicalSize, PhysicalPosition } = await import("@tauri-apps/api/window");
  const win = getCurrentWindow();
  if (lastSize.w && w !== lastSize.w) {
    const [pos, scale] = await Promise.all([win.outerPosition(), win.scaleFactor()]);
    const dx = Math.round((w - lastSize.w) * scale);
    await win.setPosition(new PhysicalPosition(pos.x - dx, pos.y));
  }
  lastSize = { w, h };
  await win.setSize(new LogicalSize(w, h));
}

export async function hideWindow(): Promise<void> {
  if (!inTauri) return;
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  await getCurrentWindow().hide();
}

/** Skips every cache except active rate-limit waits; the next snapshot is fresh. */
export async function refreshNow(): Promise<void> {
  if (!inTauri) return;
  const { invoke } = await import("@tauri-apps/api/core");
  await invoke("refresh");
}

export async function fetchLogs(): Promise<LogEntry[]> {
  if (!inTauri) {
    const ago = (s: number) => new Date(Date.now() - s * 1000).toISOString();
    return [
      { at: ago(5), source: "App", level: "ok", message: "Actualización manual", count: 1 },
      { at: ago(8), source: "Codex", level: "ok", message: "Uso leído: 22 % (5 h), 9 % (semana)", count: 14 },
      { at: ago(20), source: "Claude", level: "warn", message: "Anthropic limita las consultas (429). Próximo intento en 4 min", count: 2 },
      { at: ago(65), source: "Nube", level: "ok", message: "4 sesiones en la nube", count: 9 },
      { at: ago(70), source: "SSH root@192.168.1.10", level: "error", message: "No se pudo entrar por SSH. ¿Está autorizada tu clave?", count: 6 },
    ];
  }
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<LogEntry[]>("logs");
}

/** Installed Claude Code agents (user and recent projects), with stats. */
export async function fetchAgents(): Promise<AgentInfo[]> {
  if (!inTauri) {
    const { mockAgents } = await import("./mock");
    return mockAgents();
  }
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<AgentInfo[]>("agents");
}

/** Opens an agent's .md in VS Code (or the default editor). */
export async function openAgent(path: string): Promise<void> {
  if (!inTauri) return;
  const { invoke } = await import("@tauri-apps/api/core");
  await invoke("open_agent", { path });
}

/** Opens (or focuses) the wide Agent Workshop window. */
export async function openWorkshop(): Promise<void> {
  if (!inTauri) {
    window.open("?view=workshop", "_blank");
    return;
  }
  const { invoke } = await import("@tauri-apps/api/core");
  await invoke("open_workshop");
}

/** Teams defined by the Agent Workshop library. */
export async function fetchTeams(): Promise<TeamInfo[]> {
  if (!inTauri) {
    const { mockTeams } = await import("./mock");
    return mockTeams();
  }
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<TeamInfo[]>("teams");
}

/** Window controls for the frameless Workshop window. */
export async function minimizeWindow(): Promise<void> {
  if (!inTauri) return;
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  await getCurrentWindow().minimize();
}

export async function closeWindow(): Promise<void> {
  if (!inTauri) {
    window.close();
    return;
  }
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  await getCurrentWindow().close();
}
