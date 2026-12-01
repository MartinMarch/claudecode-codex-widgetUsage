import type { AgentInfo, Snapshot, TeamInfo } from "./types";

export function mockAgents(): AgentInfo[] {
  // The five agents of the Agent Workshop library, with their real mascots.
  const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
  return [
    {
      name: "code-explorer",
      description: "Encuentra dónde vive algo en el código y cómo fluye entre archivos. Devuelve archivo:línea. No edita.",
      model: "haiku",
      tools: ["Read", "Grep", "Glob"],
      team: "core",
      runsOn: "claude",
      scope: "Usuario",
      path: "C:\Users\demo\.claude\agents\code-explorer.md",
      mascotSvg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 16 16\" shape-rendering=\"crispEdges\"><rect x=\"3\" y=\"1\" width=\"1\" height=\"1\" fill=\"#6fd08c\"/><rect x=\"10\" y=\"1\" width=\"1\" height=\"1\" fill=\"#6fd08c\"/><rect x=\"3\" y=\"2\" width=\"2\" height=\"1\" fill=\"#6fd08c\"/><rect x=\"9\" y=\"2\" width=\"2\" height=\"1\" fill=\"#6fd08c\"/><rect x=\"2\" y=\"3\" width=\"10\" height=\"1\" fill=\"#6fd08c\"/><rect x=\"2\" y=\"4\" width=\"1\" height=\"1\" fill=\"#6fd08c\"/><rect x=\"3\" y=\"4\" width=\"1\" height=\"1\" fill=\"#f4fff6\"/><rect x=\"4\" y=\"4\" width=\"1\" height=\"1\" fill=\"#13261a\"/><rect x=\"5\" y=\"4\" width=\"4\" height=\"1\" fill=\"#6fd08c\"/><rect x=\"9\" y=\"4\" width=\"1\" height=\"1\" fill=\"#f4fff6\"/><rect x=\"10\" y=\"4\" width=\"1\" height=\"1\" fill=\"#13261a\"/><rect x=\"11\" y=\"4\" width=\"1\" height=\"1\" fill=\"#6fd08c\"/><rect x=\"2\" y=\"5\" width=\"1\" height=\"1\" fill=\"#6fd08c\"/><rect x=\"3\" y=\"5\" width=\"2\" height=\"1\" fill=\"#13261a\"/><rect x=\"5\" y=\"5\" width=\"4\" height=\"1\" fill=\"#6fd08c\"/><rect x=\"9\" y=\"5\" width=\"2\" height=\"1\" fill=\"#13261a\"/><rect x=\"11\" y=\"5\" width=\"1\" height=\"1\" fill=\"#6fd08c\"/><rect x=\"2\" y=\"6\" width=\"10\" height=\"1\" fill=\"#6fd08c\"/><rect x=\"14\" y=\"6\" width=\"2\" height=\"1\" fill=\"#3a3f4a\"/><rect x=\"2\" y=\"7\" width=\"3\" height=\"1\" fill=\"#6fd08c\"/><rect x=\"5\" y=\"7\" width=\"4\" height=\"1\" fill=\"#3e9a5c\"/><rect x=\"9\" y=\"7\" width=\"3\" height=\"1\" fill=\"#6fd08c\"/><rect x=\"13\" y=\"7\" width=\"1\" height=\"1\" fill=\"#3a3f4a\"/><rect x=\"14\" y=\"7\" width=\"2\" height=\"1\" fill=\"#bfe9ff\"/><rect x=\"2\" y=\"8\" width=\"10\" height=\"1\" fill=\"#6fd08c\"/><rect x=\"13\" y=\"8\" width=\"1\" height=\"1\" fill=\"#3a3f4a\"/><rect x=\"14\" y=\"8\" width=\"2\" height=\"1\" fill=\"#bfe9ff\"/><rect x=\"2\" y=\"9\" width=\"10\" height=\"1\" fill=\"#6fd08c\"/><rect x=\"14\" y=\"9\" width=\"2\" height=\"1\" fill=\"#3a3f4a\"/><rect x=\"3\" y=\"10\" width=\"8\" height=\"1\" fill=\"#6fd08c\"/><rect x=\"13\" y=\"10\" width=\"1\" height=\"1\" fill=\"#8a6a3a\"/><rect x=\"3\" y=\"11\" width=\"2\" height=\"1\" fill=\"#6fd08c\"/><rect x=\"9\" y=\"11\" width=\"2\" height=\"1\" fill=\"#6fd08c\"/><rect x=\"12\" y=\"11\" width=\"1\" height=\"1\" fill=\"#8a6a3a\"/><rect x=\"3\" y=\"12\" width=\"2\" height=\"1\" fill=\"#6fd08c\"/><rect x=\"9\" y=\"12\" width=\"2\" height=\"1\" fill=\"#6fd08c\"/><rect x=\"11\" y=\"12\" width=\"1\" height=\"1\" fill=\"#8a6a3a\"/><rect x=\"3\" y=\"13\" width=\"2\" height=\"1\" fill=\"#3e9a5c\"/><rect x=\"9\" y=\"13\" width=\"2\" height=\"1\" fill=\"#3e9a5c\"/></svg>",
      stats: { runs: 23, avgTokens: 4100, lastUsed: ago(0 * 86_400_000) },
    },
    {
      name: "diff-reviewer",
      description: "Revisa un diff antes de hacer commit: bugs y riesgos, ordenados por gravedad. No arregla nada.",
      model: "sonnet",
      tools: ["Read", "Grep", "Glob", "Bash"],
      team: "core",
      runsOn: "claude",
      scope: "Usuario",
      path: "C:\Users\demo\.claude\agents\diff-reviewer.md",
      mascotSvg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 16 16\" shape-rendering=\"crispEdges\"><rect x=\"5\" y=\"1\" width=\"6\" height=\"1\" fill=\"#3b2a22\"/><rect x=\"4\" y=\"2\" width=\"8\" height=\"1\" fill=\"#3b2a22\"/><rect x=\"4\" y=\"3\" width=\"1\" height=\"1\" fill=\"#3b2a22\"/><rect x=\"5\" y=\"3\" width=\"6\" height=\"1\" fill=\"#f2c9a0\"/><rect x=\"11\" y=\"3\" width=\"1\" height=\"1\" fill=\"#3b2a22\"/><rect x=\"4\" y=\"4\" width=\"1\" height=\"1\" fill=\"#d9dde8\"/><rect x=\"5\" y=\"4\" width=\"1\" height=\"1\" fill=\"#1b1b24\"/><rect x=\"6\" y=\"4\" width=\"1\" height=\"1\" fill=\"#d9dde8\"/><rect x=\"7\" y=\"4\" width=\"2\" height=\"1\" fill=\"#f2c9a0\"/><rect x=\"9\" y=\"4\" width=\"1\" height=\"1\" fill=\"#d9dde8\"/><rect x=\"10\" y=\"4\" width=\"1\" height=\"1\" fill=\"#1b1b24\"/><rect x=\"11\" y=\"4\" width=\"1\" height=\"1\" fill=\"#d9dde8\"/><rect x=\"4\" y=\"5\" width=\"3\" height=\"1\" fill=\"#d9dde8\"/><rect x=\"9\" y=\"5\" width=\"3\" height=\"1\" fill=\"#d9dde8\"/><rect x=\"4\" y=\"6\" width=\"8\" height=\"1\" fill=\"#f2c9a0\"/><rect x=\"5\" y=\"7\" width=\"2\" height=\"1\" fill=\"#f2c9a0\"/><rect x=\"7\" y=\"7\" width=\"2\" height=\"1\" fill=\"#1f7f76\"/><rect x=\"9\" y=\"7\" width=\"2\" height=\"1\" fill=\"#f2c9a0\"/><rect x=\"6\" y=\"8\" width=\"4\" height=\"1\" fill=\"#f2c9a0\"/><rect x=\"4\" y=\"9\" width=\"8\" height=\"1\" fill=\"#2fb3a6\"/><rect x=\"3\" y=\"10\" width=\"10\" height=\"1\" fill=\"#2fb3a6\"/><rect x=\"3\" y=\"11\" width=\"1\" height=\"1\" fill=\"#f2c9a0\"/><rect x=\"4\" y=\"11\" width=\"8\" height=\"1\" fill=\"#2fb3a6\"/><rect x=\"12\" y=\"11\" width=\"1\" height=\"1\" fill=\"#f2c9a0\"/><rect x=\"4\" y=\"12\" width=\"8\" height=\"1\" fill=\"#2fb3a6\"/><rect x=\"4\" y=\"13\" width=\"2\" height=\"1\" fill=\"#2c3550\"/><rect x=\"10\" y=\"13\" width=\"2\" height=\"1\" fill=\"#2c3550\"/><rect x=\"4\" y=\"14\" width=\"2\" height=\"1\" fill=\"#1b1b24\"/><rect x=\"10\" y=\"14\" width=\"2\" height=\"1\" fill=\"#1b1b24\"/></svg>",
      stats: { runs: 9, avgTokens: 11800, lastUsed: ago(1 * 86_400_000) },
    },
    {
      name: "implementer",
      description: "Implementa una tarea concreta pasándole el trabajo a Codex CLI y comprueba el resultado.",
      model: "sonnet",
      tools: ["Read", "Grep", "Glob", "Bash"],
      team: "dev",
      runsOn: "codex",
      scope: "Usuario",
      path: "C:\Users\demo\.claude\agents\implementer.md",
      mascotSvg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 16 16\" shape-rendering=\"crispEdges\"><rect x=\"7\" y=\"0\" width=\"1\" height=\"1\" fill=\"#ffd23f\"/><rect x=\"7\" y=\"1\" width=\"1\" height=\"1\" fill=\"#6b7f96\"/><rect x=\"4\" y=\"2\" width=\"8\" height=\"1\" fill=\"#9fb3c8\"/><rect x=\"4\" y=\"3\" width=\"1\" height=\"1\" fill=\"#9fb3c8\"/><rect x=\"5\" y=\"3\" width=\"6\" height=\"1\" fill=\"#6b7f96\"/><rect x=\"11\" y=\"3\" width=\"1\" height=\"1\" fill=\"#9fb3c8\"/><rect x=\"4\" y=\"4\" width=\"1\" height=\"1\" fill=\"#9fb3c8\"/><rect x=\"5\" y=\"4\" width=\"1\" height=\"1\" fill=\"#6b7f96\"/><rect x=\"6\" y=\"4\" width=\"1\" height=\"1\" fill=\"#5cc8ff\"/><rect x=\"7\" y=\"4\" width=\"2\" height=\"1\" fill=\"#6b7f96\"/><rect x=\"9\" y=\"4\" width=\"1\" height=\"1\" fill=\"#5cc8ff\"/><rect x=\"10\" y=\"4\" width=\"1\" height=\"1\" fill=\"#6b7f96\"/><rect x=\"11\" y=\"4\" width=\"1\" height=\"1\" fill=\"#9fb3c8\"/><rect x=\"4\" y=\"5\" width=\"1\" height=\"1\" fill=\"#9fb3c8\"/><rect x=\"5\" y=\"5\" width=\"6\" height=\"1\" fill=\"#6b7f96\"/><rect x=\"11\" y=\"5\" width=\"1\" height=\"1\" fill=\"#9fb3c8\"/><rect x=\"4\" y=\"6\" width=\"2\" height=\"1\" fill=\"#9fb3c8\"/><rect x=\"6\" y=\"6\" width=\"4\" height=\"1\" fill=\"#141a24\"/><rect x=\"10\" y=\"6\" width=\"2\" height=\"1\" fill=\"#9fb3c8\"/><rect x=\"6\" y=\"7\" width=\"4\" height=\"1\" fill=\"#6b7f96\"/><rect x=\"3\" y=\"8\" width=\"10\" height=\"1\" fill=\"#9fb3c8\"/><rect x=\"2\" y=\"9\" width=\"3\" height=\"1\" fill=\"#9fb3c8\"/><rect x=\"5\" y=\"9\" width=\"6\" height=\"1\" fill=\"#6b7f96\"/><rect x=\"11\" y=\"9\" width=\"3\" height=\"1\" fill=\"#9fb3c8\"/><rect x=\"14\" y=\"9\" width=\"1\" height=\"1\" fill=\"#ff9f43\"/><rect x=\"2\" y=\"10\" width=\"2\" height=\"1\" fill=\"#9fb3c8\"/><rect x=\"5\" y=\"10\" width=\"6\" height=\"1\" fill=\"#9fb3c8\"/><rect x=\"12\" y=\"10\" width=\"1\" height=\"1\" fill=\"#9fb3c8\"/><rect x=\"13\" y=\"10\" width=\"2\" height=\"1\" fill=\"#ff9f43\"/><rect x=\"2\" y=\"11\" width=\"2\" height=\"1\" fill=\"#9fb3c8\"/><rect x=\"5\" y=\"11\" width=\"6\" height=\"1\" fill=\"#9fb3c8\"/><rect x=\"13\" y=\"11\" width=\"1\" height=\"1\" fill=\"#ff9f43\"/><rect x=\"5\" y=\"12\" width=\"2\" height=\"1\" fill=\"#9fb3c8\"/><rect x=\"9\" y=\"12\" width=\"2\" height=\"1\" fill=\"#9fb3c8\"/><rect x=\"5\" y=\"13\" width=\"2\" height=\"1\" fill=\"#6b7f96\"/><rect x=\"9\" y=\"13\" width=\"2\" height=\"1\" fill=\"#6b7f96\"/><rect x=\"4\" y=\"14\" width=\"3\" height=\"1\" fill=\"#6b7f96\"/><rect x=\"9\" y=\"14\" width=\"3\" height=\"1\" fill=\"#6b7f96\"/></svg>",
      stats: { runs: 14, avgTokens: 7300, lastUsed: ago(0 * 86_400_000) },
    },
    {
      name: "sre-homelab",
      description: "Diagnostica el servidor por SSH: servicios, disco, contenedores. Solo lee y propone el arreglo.",
      model: "sonnet",
      tools: ["Bash", "Read"],
      team: "infra",
      runsOn: "claude",
      scope: "Usuario",
      path: "C:\Users\demo\.claude\agents\sre-homelab.md",
      mascotSvg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 16 16\" shape-rendering=\"crispEdges\"><rect x=\"5\" y=\"1\" width=\"6\" height=\"1\" fill=\"#ffcf4a\"/><rect x=\"4\" y=\"2\" width=\"4\" height=\"1\" fill=\"#ffcf4a\"/><rect x=\"8\" y=\"2\" width=\"1\" height=\"1\" fill=\"#fffbe6\"/><rect x=\"9\" y=\"2\" width=\"3\" height=\"1\" fill=\"#ffcf4a\"/><rect x=\"3\" y=\"3\" width=\"2\" height=\"1\" fill=\"#e0a91f\"/><rect x=\"5\" y=\"3\" width=\"6\" height=\"1\" fill=\"#ffcf4a\"/><rect x=\"11\" y=\"3\" width=\"2\" height=\"1\" fill=\"#e0a91f\"/><rect x=\"3\" y=\"4\" width=\"10\" height=\"1\" fill=\"#5b7fa6\"/><rect x=\"3\" y=\"5\" width=\"1\" height=\"1\" fill=\"#5b7fa6\"/><rect x=\"4\" y=\"5\" width=\"1\" height=\"1\" fill=\"#fffbe6\"/><rect x=\"5\" y=\"5\" width=\"1\" height=\"1\" fill=\"#0f1724\"/><rect x=\"6\" y=\"5\" width=\"4\" height=\"1\" fill=\"#5b7fa6\"/><rect x=\"10\" y=\"5\" width=\"1\" height=\"1\" fill=\"#fffbe6\"/><rect x=\"11\" y=\"5\" width=\"1\" height=\"1\" fill=\"#0f1724\"/><rect x=\"12\" y=\"5\" width=\"1\" height=\"1\" fill=\"#5b7fa6\"/><rect x=\"3\" y=\"6\" width=\"1\" height=\"1\" fill=\"#5b7fa6\"/><rect x=\"4\" y=\"6\" width=\"2\" height=\"1\" fill=\"#0f1724\"/><rect x=\"6\" y=\"6\" width=\"4\" height=\"1\" fill=\"#5b7fa6\"/><rect x=\"10\" y=\"6\" width=\"2\" height=\"1\" fill=\"#0f1724\"/><rect x=\"12\" y=\"6\" width=\"1\" height=\"1\" fill=\"#5b7fa6\"/><rect x=\"3\" y=\"7\" width=\"10\" height=\"1\" fill=\"#5b7fa6\"/><rect x=\"3\" y=\"8\" width=\"3\" height=\"1\" fill=\"#5b7fa6\"/><rect x=\"6\" y=\"8\" width=\"4\" height=\"1\" fill=\"#0f1724\"/><rect x=\"10\" y=\"8\" width=\"3\" height=\"1\" fill=\"#5b7fa6\"/><rect x=\"3\" y=\"9\" width=\"10\" height=\"1\" fill=\"#5b7fa6\"/><rect x=\"2\" y=\"10\" width=\"12\" height=\"1\" fill=\"#5b7fa6\"/><rect x=\"2\" y=\"11\" width=\"2\" height=\"1\" fill=\"#5b7fa6\"/><rect x=\"5\" y=\"11\" width=\"6\" height=\"1\" fill=\"#5b7fa6\"/><rect x=\"12\" y=\"11\" width=\"2\" height=\"1\" fill=\"#5b7fa6\"/><rect x=\"5\" y=\"12\" width=\"2\" height=\"1\" fill=\"#5b7fa6\"/><rect x=\"9\" y=\"12\" width=\"2\" height=\"1\" fill=\"#5b7fa6\"/><rect x=\"5\" y=\"13\" width=\"2\" height=\"1\" fill=\"#3d5a7c\"/><rect x=\"9\" y=\"13\" width=\"2\" height=\"1\" fill=\"#3d5a7c\"/></svg>",
      stats: { runs: 3, avgTokens: 15200, lastUsed: ago(4 * 86_400_000) },
    },
    {
      name: "designer",
      description: "Diseña y construye interfaces con una dirección visual clara, usando los tokens del proyecto.",
      model: "opus",
      tools: ["Read", "Write", "Edit", "Glob", "Grep"],
      team: "web-design",
      runsOn: "claude",
      scope: "Usuario",
      path: "C:\Users\demo\.claude\agents\designer.md",
      mascotSvg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 16 16\" shape-rendering=\"crispEdges\"><rect x=\"4\" y=\"1\" width=\"7\" height=\"1\" fill=\"#e0525a\"/><rect x=\"3\" y=\"2\" width=\"9\" height=\"1\" fill=\"#e0525a\"/><rect x=\"12\" y=\"2\" width=\"1\" height=\"1\" fill=\"#b93a42\"/><rect x=\"4\" y=\"3\" width=\"7\" height=\"1\" fill=\"#1f1a2e\"/><rect x=\"4\" y=\"4\" width=\"1\" height=\"1\" fill=\"#1f1a2e\"/><rect x=\"5\" y=\"4\" width=\"6\" height=\"1\" fill=\"#f5cfa8\"/><rect x=\"11\" y=\"4\" width=\"1\" height=\"1\" fill=\"#1f1a2e\"/><rect x=\"4\" y=\"5\" width=\"1\" height=\"1\" fill=\"#f5cfa8\"/><rect x=\"5\" y=\"5\" width=\"1\" height=\"1\" fill=\"#1b1b24\"/><rect x=\"6\" y=\"5\" width=\"3\" height=\"1\" fill=\"#f5cfa8\"/><rect x=\"9\" y=\"5\" width=\"1\" height=\"1\" fill=\"#1b1b24\"/><rect x=\"10\" y=\"5\" width=\"2\" height=\"1\" fill=\"#f5cfa8\"/><rect x=\"4\" y=\"6\" width=\"8\" height=\"1\" fill=\"#f5cfa8\"/><rect x=\"5\" y=\"7\" width=\"2\" height=\"1\" fill=\"#f5cfa8\"/><rect x=\"7\" y=\"7\" width=\"2\" height=\"1\" fill=\"#b93a42\"/><rect x=\"9\" y=\"7\" width=\"2\" height=\"1\" fill=\"#f5cfa8\"/><rect x=\"6\" y=\"8\" width=\"4\" height=\"1\" fill=\"#f5cfa8\"/><rect x=\"4\" y=\"9\" width=\"8\" height=\"1\" fill=\"#a371f7\"/><rect x=\"3\" y=\"10\" width=\"10\" height=\"1\" fill=\"#a371f7\"/><rect x=\"13\" y=\"10\" width=\"2\" height=\"1\" fill=\"#f1e6d2\"/><rect x=\"3\" y=\"11\" width=\"1\" height=\"1\" fill=\"#f5cfa8\"/><rect x=\"4\" y=\"11\" width=\"8\" height=\"1\" fill=\"#a371f7\"/><rect x=\"12\" y=\"11\" width=\"1\" height=\"1\" fill=\"#f1e6d2\"/><rect x=\"13\" y=\"11\" width=\"1\" height=\"1\" fill=\"#ff8f70\"/><rect x=\"14\" y=\"11\" width=\"1\" height=\"1\" fill=\"#5cc8ff\"/><rect x=\"4\" y=\"12\" width=\"8\" height=\"1\" fill=\"#a371f7\"/><rect x=\"12\" y=\"12\" width=\"1\" height=\"1\" fill=\"#f1e6d2\"/><rect x=\"13\" y=\"12\" width=\"1\" height=\"1\" fill=\"#6fd08c\"/><rect x=\"14\" y=\"12\" width=\"1\" height=\"1\" fill=\"#f1e6d2\"/><rect x=\"4\" y=\"13\" width=\"2\" height=\"1\" fill=\"#1f1a2e\"/><rect x=\"10\" y=\"13\" width=\"2\" height=\"1\" fill=\"#1f1a2e\"/><rect x=\"4\" y=\"14\" width=\"2\" height=\"1\" fill=\"#1b1b24\"/><rect x=\"10\" y=\"14\" width=\"2\" height=\"1\" fill=\"#1b1b24\"/></svg>",
      stats: { runs: 2, avgTokens: 26400, lastUsed: ago(2 * 86_400_000) },
    },
    {
      name: "web-builder",
      description: "Construye páginas a partir de un diseño ya decidido, pasándole el trabajo a Codex, y comprueba que compila.",
      model: "sonnet",
      tools: ["Read", "Grep", "Glob", "Bash"],
      team: "web-design",
      runsOn: "codex",
      scope: "Usuario",
      path: "C:\Users\demo\.claude\agents\web-builder.md",
      mascotSvg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 16 16\" shape-rendering=\"crispEdges\"><rect x=\"4\" y=\"2\" width=\"8\" height=\"1\" fill=\"#ff9f43\"/><rect x=\"3\" y=\"3\" width=\"10\" height=\"1\" fill=\"#ff9f43\"/><rect x=\"3\" y=\"4\" width=\"1\" height=\"1\" fill=\"#ff9f43\"/><rect x=\"4\" y=\"4\" width=\"8\" height=\"1\" fill=\"#5cc8ff\"/><rect x=\"12\" y=\"4\" width=\"1\" height=\"1\" fill=\"#ff9f43\"/><rect x=\"3\" y=\"5\" width=\"1\" height=\"1\" fill=\"#ff9f43\"/><rect x=\"4\" y=\"5\" width=\"1\" height=\"1\" fill=\"#5cc8ff\"/><rect x=\"5\" y=\"5\" width=\"1\" height=\"1\" fill=\"#fff4e6\"/><rect x=\"6\" y=\"5\" width=\"1\" height=\"1\" fill=\"#1a1208\"/><rect x=\"7\" y=\"5\" width=\"2\" height=\"1\" fill=\"#5cc8ff\"/><rect x=\"9\" y=\"5\" width=\"1\" height=\"1\" fill=\"#fff4e6\"/><rect x=\"10\" y=\"5\" width=\"1\" height=\"1\" fill=\"#1a1208\"/><rect x=\"11\" y=\"5\" width=\"1\" height=\"1\" fill=\"#5cc8ff\"/><rect x=\"12\" y=\"5\" width=\"1\" height=\"1\" fill=\"#ff9f43\"/><rect x=\"3\" y=\"6\" width=\"10\" height=\"1\" fill=\"#ff9f43\"/><rect x=\"3\" y=\"7\" width=\"5\" height=\"1\" fill=\"#ff9f43\"/><rect x=\"8\" y=\"7\" width=\"1\" height=\"1\" fill=\"#1a1208\"/><rect x=\"9\" y=\"7\" width=\"4\" height=\"1\" fill=\"#ff9f43\"/><rect x=\"3\" y=\"8\" width=\"10\" height=\"1\" fill=\"#ff9f43\"/><rect x=\"2\" y=\"9\" width=\"12\" height=\"1\" fill=\"#ff9f43\"/><rect x=\"2\" y=\"10\" width=\"2\" height=\"1\" fill=\"#ff9f43\"/><rect x=\"5\" y=\"10\" width=\"6\" height=\"1\" fill=\"#ff9f43\"/><rect x=\"12\" y=\"10\" width=\"2\" height=\"1\" fill=\"#ff9f43\"/><rect x=\"15\" y=\"10\" width=\"1\" height=\"1\" fill=\"#c9ced8\"/><rect x=\"2\" y=\"11\" width=\"2\" height=\"1\" fill=\"#d9762a\"/><rect x=\"5\" y=\"11\" width=\"6\" height=\"1\" fill=\"#ff9f43\"/><rect x=\"12\" y=\"11\" width=\"2\" height=\"1\" fill=\"#d9762a\"/><rect x=\"14\" y=\"11\" width=\"2\" height=\"1\" fill=\"#c9ced8\"/><rect x=\"5\" y=\"12\" width=\"2\" height=\"1\" fill=\"#ff9f43\"/><rect x=\"9\" y=\"12\" width=\"2\" height=\"1\" fill=\"#ff9f43\"/><rect x=\"14\" y=\"12\" width=\"1\" height=\"1\" fill=\"#6b4a2a\"/><rect x=\"5\" y=\"13\" width=\"2\" height=\"1\" fill=\"#d9762a\"/><rect x=\"9\" y=\"13\" width=\"2\" height=\"1\" fill=\"#d9762a\"/><rect x=\"13\" y=\"13\" width=\"1\" height=\"1\" fill=\"#6b4a2a\"/></svg>",
      stats: { runs: 6, avgTokens: 9800, lastUsed: ago(1 * 86_400_000) },
    },
    {
      name: "copywriter",
      description: "Escribe o afina los textos de una web: titulares, botones, formularios y errores, en la voz de la marca.",
      model: "haiku",
      tools: ["Read", "Grep", "Glob"],
      team: "web-design",
      runsOn: "claude",
      scope: "Usuario",
      path: "C:\Users\demo\.claude\agents\copywriter.md",
      mascotSvg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 16 16\" shape-rendering=\"crispEdges\"><rect x=\"10\" y=\"0\" width=\"1\" height=\"1\" fill=\"#3a3f4a\"/><rect x=\"9\" y=\"1\" width=\"1\" height=\"1\" fill=\"#ffd23f\"/><rect x=\"10\" y=\"1\" width=\"1\" height=\"1\" fill=\"#3a3f4a\"/><rect x=\"8\" y=\"2\" width=\"2\" height=\"1\" fill=\"#ffd23f\"/><rect x=\"4\" y=\"3\" width=\"3\" height=\"1\" fill=\"#ff8fc7\"/><rect x=\"7\" y=\"3\" width=\"2\" height=\"1\" fill=\"#ffd23f\"/><rect x=\"9\" y=\"3\" width=\"3\" height=\"1\" fill=\"#ff8fc7\"/><rect x=\"3\" y=\"4\" width=\"3\" height=\"1\" fill=\"#ff8fc7\"/><rect x=\"6\" y=\"4\" width=\"1\" height=\"1\" fill=\"#ffd23f\"/><rect x=\"7\" y=\"4\" width=\"5\" height=\"1\" fill=\"#ff8fc7\"/><rect x=\"3\" y=\"5\" width=\"1\" height=\"1\" fill=\"#ff8fc7\"/><rect x=\"4\" y=\"5\" width=\"1\" height=\"1\" fill=\"#fff0f7\"/><rect x=\"5\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2a0f1d\"/><rect x=\"6\" y=\"5\" width=\"3\" height=\"1\" fill=\"#ff8fc7\"/><rect x=\"9\" y=\"5\" width=\"1\" height=\"1\" fill=\"#fff0f7\"/><rect x=\"10\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2a0f1d\"/><rect x=\"11\" y=\"5\" width=\"1\" height=\"1\" fill=\"#ff8fc7\"/><rect x=\"3\" y=\"6\" width=\"1\" height=\"1\" fill=\"#ff8fc7\"/><rect x=\"4\" y=\"6\" width=\"2\" height=\"1\" fill=\"#2a0f1d\"/><rect x=\"6\" y=\"6\" width=\"3\" height=\"1\" fill=\"#ff8fc7\"/><rect x=\"9\" y=\"6\" width=\"2\" height=\"1\" fill=\"#2a0f1d\"/><rect x=\"11\" y=\"6\" width=\"1\" height=\"1\" fill=\"#ff8fc7\"/><rect x=\"3\" y=\"7\" width=\"10\" height=\"1\" fill=\"#ff8fc7\"/><rect x=\"3\" y=\"8\" width=\"2\" height=\"1\" fill=\"#ff8fc7\"/><rect x=\"5\" y=\"8\" width=\"6\" height=\"1\" fill=\"#2a0f1d\"/><rect x=\"11\" y=\"8\" width=\"2\" height=\"1\" fill=\"#ff8fc7\"/><rect x=\"3\" y=\"9\" width=\"10\" height=\"1\" fill=\"#ff8fc7\"/><rect x=\"2\" y=\"10\" width=\"12\" height=\"1\" fill=\"#ff8fc7\"/><rect x=\"2\" y=\"11\" width=\"2\" height=\"1\" fill=\"#ff8fc7\"/><rect x=\"5\" y=\"11\" width=\"6\" height=\"1\" fill=\"#ff8fc7\"/><rect x=\"12\" y=\"11\" width=\"2\" height=\"1\" fill=\"#ff8fc7\"/><rect x=\"5\" y=\"12\" width=\"2\" height=\"1\" fill=\"#ff8fc7\"/><rect x=\"9\" y=\"12\" width=\"2\" height=\"1\" fill=\"#ff8fc7\"/><rect x=\"5\" y=\"13\" width=\"2\" height=\"1\" fill=\"#d9649f\"/><rect x=\"9\" y=\"13\" width=\"2\" height=\"1\" fill=\"#d9649f\"/></svg>",
      stats: { runs: 5, avgTokens: 2600, lastUsed: ago(0 * 86_400_000) },
    },
    {
      name: "web-auditor",
      description: "Revisa accesibilidad, rendimiento y SEO del código de una web y devuelve una lista priorizada.",
      model: "haiku",
      tools: ["Read", "Grep", "Glob", "Bash"],
      team: "web-design",
      runsOn: "claude",
      scope: "Usuario",
      path: "C:\Users\demo\.claude\agents\web-auditor.md",
      mascotSvg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 16 16\" shape-rendering=\"crispEdges\"><rect x=\"5\" y=\"1\" width=\"6\" height=\"1\" fill=\"#2b2b3a\"/><rect x=\"4\" y=\"2\" width=\"8\" height=\"1\" fill=\"#2b2b3a\"/><rect x=\"4\" y=\"3\" width=\"1\" height=\"1\" fill=\"#2b2b3a\"/><rect x=\"5\" y=\"3\" width=\"6\" height=\"1\" fill=\"#f2c9a0\"/><rect x=\"11\" y=\"3\" width=\"1\" height=\"1\" fill=\"#2b2b3a\"/><rect x=\"4\" y=\"4\" width=\"1\" height=\"1\" fill=\"#f2c9a0\"/><rect x=\"5\" y=\"4\" width=\"1\" height=\"1\" fill=\"#1b1b24\"/><rect x=\"6\" y=\"4\" width=\"3\" height=\"1\" fill=\"#f2c9a0\"/><rect x=\"9\" y=\"4\" width=\"1\" height=\"1\" fill=\"#1b1b24\"/><rect x=\"10\" y=\"4\" width=\"1\" height=\"1\" fill=\"#f2c9a0\"/><rect x=\"4\" y=\"5\" width=\"8\" height=\"1\" fill=\"#f2c9a0\"/><rect x=\"5\" y=\"6\" width=\"6\" height=\"1\" fill=\"#f2c9a0\"/><rect x=\"6\" y=\"7\" width=\"4\" height=\"1\" fill=\"#f2c9a0\"/><rect x=\"4\" y=\"8\" width=\"8\" height=\"1\" fill=\"#4b6cb7\"/><rect x=\"3\" y=\"9\" width=\"7\" height=\"1\" fill=\"#4b6cb7\"/><rect x=\"10\" y=\"9\" width=\"5\" height=\"1\" fill=\"#e9e2cf\"/><rect x=\"3\" y=\"10\" width=\"1\" height=\"1\" fill=\"#f2c9a0\"/><rect x=\"4\" y=\"10\" width=\"7\" height=\"1\" fill=\"#4b6cb7\"/><rect x=\"11\" y=\"10\" width=\"1\" height=\"1\" fill=\"#e9e2cf\"/><rect x=\"12\" y=\"10\" width=\"1\" height=\"1\" fill=\"#3fb96b\"/><rect x=\"13\" y=\"10\" width=\"2\" height=\"1\" fill=\"#e9e2cf\"/><rect x=\"4\" y=\"11\" width=\"7\" height=\"1\" fill=\"#4b6cb7\"/><rect x=\"11\" y=\"11\" width=\"2\" height=\"1\" fill=\"#e9e2cf\"/><rect x=\"13\" y=\"11\" width=\"1\" height=\"1\" fill=\"#3fb96b\"/><rect x=\"14\" y=\"11\" width=\"1\" height=\"1\" fill=\"#e9e2cf\"/><rect x=\"4\" y=\"12\" width=\"7\" height=\"1\" fill=\"#4b6cb7\"/><rect x=\"11\" y=\"12\" width=\"4\" height=\"1\" fill=\"#e9e2cf\"/><rect x=\"4\" y=\"13\" width=\"2\" height=\"1\" fill=\"#2c3550\"/><rect x=\"10\" y=\"13\" width=\"2\" height=\"1\" fill=\"#2c3550\"/><rect x=\"4\" y=\"14\" width=\"2\" height=\"1\" fill=\"#1b1b24\"/><rect x=\"10\" y=\"14\" width=\"2\" height=\"1\" fill=\"#1b1b24\"/></svg>",
      stats: { runs: 1, avgTokens: 5400, lastUsed: ago(3 * 86_400_000) },
    }
  ];
}

/**
 * Realistic sample data for `npm run dev` in a plain browser.
 * Add `?demo=hot` (Claude about to hit its limit) or `?demo=empty`
 * (nothing installed, no sessions) to preview the other states.
 */
export function mockSnapshot(): Snapshot {
  const demo = new URLSearchParams(location.search).get("demo");
  const base = normal();
  if (demo === "hot") {
    base.claude.primary = { usedPercent: 88, resetsAt: new Date(Date.now() + 150 * 60_000).toISOString(), windowMinutes: 300 };
    base.claude.secondary = { usedPercent: 79, resetsAt: new Date(Date.now() + 26 * 3600_000).toISOString(), windowMinutes: 10080 };
  }
  if (demo === "empty") {
    base.claude = { ...base.claude, status: "error", primary: null, secondary: null, tokens5h: null,
      message: "La sesión de Claude Code caducó. Abre `claude` una vez para renovarla." };
    base.codex = { ...base.codex, status: "unavailable", primary: null, secondary: null, tokens5h: null, plan: null,
      message: "Codex no está instalado en este equipo." };
    base.copilot = { ...base.copilot, status: "unavailable", primary: null, plan: null, observedAt: null,
      message: "Inicia sesión en Copilot CLI (`copilot`, luego `/login`)." };
    base.projects = [];
    base.environments = base.environments.filter((env) => env.kind === "local");
  }
  return base;
}

function normal(): Snapshot {
  const now = Date.now();
  const at = (min: number) => new Date(now + min * 60_000).toISOString();
  const widgetCwd = "C:\\Code\\claudecode-codex-widgetUsage";
  const landingCwd = "/srv/landing-web";
  const remoteEnv = "ssh:dev@beelink";
  return {
    takenAt: new Date(now).toISOString(),
    claude: {
      provider: "claude",
      status: "ok",
      message: null,
      plan: "max",
      primary: { usedPercent: 64, resetsAt: at(92), windowMinutes: 300 },
      secondary: { usedPercent: 41, resetsAt: at(60 * 24 * 3 + 200), windowMinutes: 10080 },
      tokens5h: 18_420_000,
      observedAt: new Date(now).toISOString(),
    },
    codex: {
      provider: "codex",
      status: "ok",
      message: null,
      plan: "plus",
      primary: { usedPercent: 22, resetsAt: at(201), windowMinutes: 300 },
      secondary: { usedPercent: 9, resetsAt: at(60 * 24 * 5 + 30), windowMinutes: 10080 },
      tokens5h: 2_310_000,
      observedAt: new Date(now - 4 * 60_000).toISOString(),
    },
    copilot: {
      provider: "copilot",
      status: "ok",
      message: null,
      plan: "free",
      primary: { usedPercent: 12, resetsAt: "2027-01-01T00:00:00.000Z", windowMinutes: 43200 },
      secondary: null,
      tokens5h: null,
      observedAt: at(0),
    },
    environments: [
      { id: "local", name: "Este PC", kind: "local" },
      { id: remoteEnv, name: "beelink", kind: "ssh" },
    ],
    projects: [
      {
        id: widgetCwd.toLowerCase(),
        envId: "local",
        name: "claudecode-codex-widgetUsage",
        cwd: widgetCwd,
        lastActivity: at(0),
        working: true,
        asleep: false,
        boss: {
          id: "c1", provider: "claude", title: "Contexto de la herramienta",
          envId: "local", cwd: widgetCwd, lastActivity: at(0), working: true, asleep: false, fromClaude: false,
          contextPercent: 68, contextApprox: false, subagents: [], moreSubagents: 0,
        },
        crew: [
          { id: "x1", kind: "codex", agentType: null, runsOn: "codex", name: "Pauli", working: true, asleep: false, contextPercent: 42, lastActivity: at(-0.05) },
          { id: "x2", kind: "codex", agentType: null, runsOn: "codex", name: "Erdos", working: true, asleep: false, contextPercent: 37, lastActivity: at(-0.1) },
          { id: "x3", kind: "codex", agentType: null, runsOn: "codex", name: "Newton", working: true, asleep: false, contextPercent: 54, lastActivity: at(-0.15) },
          { id: "a1", kind: "claude-sub", agentType: "code-explorer", runsOn: "claude", name: "code-explorer", working: true, asleep: false, contextPercent: null, lastActivity: at(-0.2) },
          { id: "a2", kind: "claude-sub", agentType: "implementer", runsOn: "codex", name: "implementer", working: true, asleep: false, contextPercent: null, lastActivity: at(-0.25) },
          { id: "p1", kind: "copilot", agentType: null, runsOn: "copilot", name: "claudecode-codex-widgetUsage", working: true, asleep: false, contextPercent: null, lastActivity: at(-0.3) },
          { id: "x4", kind: "codex", agentType: null, runsOn: "codex", name: "graphify", working: false, asleep: false, contextPercent: 23, lastActivity: at(-1) },
        ],
        moreCrew: 0,
      },
      {
        id: landingCwd,
        envId: remoteEnv,
        name: "landing-web",
        cwd: landingCwd,
        lastActivity: at(-120),
        working: false,
        asleep: true,
        boss: {
          id: "c2", provider: "claude", title: "landing",
          envId: remoteEnv, cwd: landingCwd, lastActivity: at(-120), working: false, asleep: true, fromClaude: false,
          contextPercent: 91, contextApprox: false, subagents: [], moreSubagents: 0,
        },
        crew: [
          { id: "x5", kind: "codex", agentType: null, runsOn: "codex", name: "Pruebas", working: false, asleep: true, contextPercent: 43, lastActivity: at(-125) },
          { id: "x6", kind: "codex", agentType: null, runsOn: "codex", name: "Revisión", working: false, asleep: true, contextPercent: 31, lastActivity: at(-130) },
        ],
        moreCrew: 0,
      },
    ],
  };
}


export function mockTeams(): TeamInfo[] {
  return [
    {
      name: "web-design",
      title: "Diseño web",
      description: "Diseña, construye y pule webs con buen gusto: el diseñador decide el aspecto, el constructor lo levanta con Codex, la redactora pone las palabras y el auditor lo revisa antes de publicar.",
      lead: "designer",
      members: ["designer", "web-builder", "copywriter", "web-auditor"],
      mascotSvg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 16 16\" shape-rendering=\"crispEdges\"><rect x=\"1\" y=\"1\" width=\"14\" height=\"1\" fill=\"#2a3150\"/><rect x=\"1\" y=\"2\" width=\"1\" height=\"1\" fill=\"#2a3150\"/><rect x=\"2\" y=\"2\" width=\"1\" height=\"1\" fill=\"#ff6b6b\"/><rect x=\"3\" y=\"2\" width=\"1\" height=\"1\" fill=\"#2a3150\"/><rect x=\"4\" y=\"2\" width=\"1\" height=\"1\" fill=\"#ffd23f\"/><rect x=\"5\" y=\"2\" width=\"1\" height=\"1\" fill=\"#2a3150\"/><rect x=\"6\" y=\"2\" width=\"1\" height=\"1\" fill=\"#6fd08c\"/><rect x=\"7\" y=\"2\" width=\"8\" height=\"1\" fill=\"#2a3150\"/><rect x=\"1\" y=\"3\" width=\"14\" height=\"1\" fill=\"#2a3150\"/><rect x=\"1\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2a3150\"/><rect x=\"2\" y=\"4\" width=\"12\" height=\"1\" fill=\"#3b4470\"/><rect x=\"14\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2a3150\"/><rect x=\"1\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2a3150\"/><rect x=\"2\" y=\"5\" width=\"1\" height=\"1\" fill=\"#3b4470\"/><rect x=\"3\" y=\"5\" width=\"6\" height=\"1\" fill=\"#5cc8ff\"/><rect x=\"9\" y=\"5\" width=\"1\" height=\"1\" fill=\"#3b4470\"/><rect x=\"10\" y=\"5\" width=\"3\" height=\"1\" fill=\"#eef2ff\"/><rect x=\"13\" y=\"5\" width=\"1\" height=\"1\" fill=\"#3b4470\"/><rect x=\"14\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2a3150\"/><rect x=\"1\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2a3150\"/><rect x=\"2\" y=\"6\" width=\"1\" height=\"1\" fill=\"#3b4470\"/><rect x=\"3\" y=\"6\" width=\"6\" height=\"1\" fill=\"#5cc8ff\"/><rect x=\"9\" y=\"6\" width=\"1\" height=\"1\" fill=\"#3b4470\"/><rect x=\"10\" y=\"6\" width=\"3\" height=\"1\" fill=\"#eef2ff\"/><rect x=\"13\" y=\"6\" width=\"1\" height=\"1\" fill=\"#3b4470\"/><rect x=\"14\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2a3150\"/><rect x=\"1\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2a3150\"/><rect x=\"2\" y=\"7\" width=\"1\" height=\"1\" fill=\"#3b4470\"/><rect x=\"3\" y=\"7\" width=\"6\" height=\"1\" fill=\"#5cc8ff\"/><rect x=\"9\" y=\"7\" width=\"5\" height=\"1\" fill=\"#3b4470\"/><rect x=\"14\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2a3150\"/><rect x=\"1\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2a3150\"/><rect x=\"2\" y=\"8\" width=\"8\" height=\"1\" fill=\"#3b4470\"/><rect x=\"10\" y=\"8\" width=\"3\" height=\"1\" fill=\"#a371f7\"/><rect x=\"13\" y=\"8\" width=\"1\" height=\"1\" fill=\"#3b4470\"/><rect x=\"14\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2a3150\"/><rect x=\"1\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2a3150\"/><rect x=\"2\" y=\"9\" width=\"1\" height=\"1\" fill=\"#3b4470\"/><rect x=\"3\" y=\"9\" width=\"6\" height=\"1\" fill=\"#eef2ff\"/><rect x=\"9\" y=\"9\" width=\"1\" height=\"1\" fill=\"#3b4470\"/><rect x=\"10\" y=\"9\" width=\"3\" height=\"1\" fill=\"#a371f7\"/><rect x=\"13\" y=\"9\" width=\"1\" height=\"1\" fill=\"#3b4470\"/><rect x=\"14\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2a3150\"/><rect x=\"1\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2a3150\"/><rect x=\"2\" y=\"10\" width=\"12\" height=\"1\" fill=\"#3b4470\"/><rect x=\"14\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2a3150\"/><rect x=\"1\" y=\"11\" width=\"1\" height=\"1\" fill=\"#2a3150\"/><rect x=\"2\" y=\"11\" width=\"1\" height=\"1\" fill=\"#3b4470\"/><rect x=\"3\" y=\"11\" width=\"4\" height=\"1\" fill=\"#eef2ff\"/><rect x=\"7\" y=\"11\" width=\"1\" height=\"1\" fill=\"#3b4470\"/><rect x=\"8\" y=\"11\" width=\"5\" height=\"1\" fill=\"#eef2ff\"/><rect x=\"13\" y=\"11\" width=\"1\" height=\"1\" fill=\"#3b4470\"/><rect x=\"14\" y=\"11\" width=\"1\" height=\"1\" fill=\"#2a3150\"/><rect x=\"1\" y=\"12\" width=\"1\" height=\"1\" fill=\"#2a3150\"/><rect x=\"2\" y=\"12\" width=\"12\" height=\"1\" fill=\"#3b4470\"/><rect x=\"14\" y=\"12\" width=\"1\" height=\"1\" fill=\"#2a3150\"/><rect x=\"1\" y=\"13\" width=\"14\" height=\"1\" fill=\"#2a3150\"/></svg>",
    },
  ];
}
