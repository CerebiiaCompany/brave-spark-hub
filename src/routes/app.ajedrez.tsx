import { createFileRoute } from "@tanstack/react-router";
import { ChessCreate, ChessLobby } from "@/components/chess/chess-lobby";
import { ChessTournament } from "@/components/chess/chess-tournament";
import { ChessMatch } from "@/components/chess/chess-match";

type Search = { torneo?: string; partida?: string; vista?: string; crear?: string };
const KEYS = ["torneo", "partida", "vista", "crear"] as const;

export const Route = createFileRoute("/app/ajedrez")({
  head: () => ({
    meta: [
      { title: "Campeonato de Ajedrez — Liderazgo Valiente" },
      { name: "description", content: "Juega un campeonato de ajedrez: clasificatorios por grupos, llaves de eliminación y final." },
      { property: "og:title", content: "Campeonato de Ajedrez — Liderazgo Valiente" },
      { property: "og:description", content: "Ajedrez en línea tipo campeonato: clasificatorios, semifinales y final." },
      { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    ],
  }),
  // El campeonato, su pestaña y la partida abierta viven en la URL para poder compartir el enlace y volver atrás.
  validateSearch: (s: Record<string, unknown>): Search => Object.fromEntries(KEYS.flatMap((k) => (typeof s[k] === "string" && s[k] ? [[k, s[k]]] : []))),
  component: Ajedrez,
});

function Ajedrez() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const go = (next: Search) => { void navigate({ to: ".", search: next }); window.scrollTo({ top: 0 }); };

  if (search.partida) return <ChessMatch id={search.partida} onBack={(torneo) => go(torneo ?? search.torneo ? { torneo: torneo ?? search.torneo ?? "" } : {})} />;
  if (search.torneo) return <ChessTournament id={search.torneo} vista={search.vista} onBack={() => go({})} onVista={(vista) => { void navigate({ to: ".", search: { torneo: search.torneo ?? "", ...(vista === "resumen" ? {} : { vista }) }, replace: true }); }} onMatch={(partida) => go({ torneo: search.torneo ?? "", partida })} />;
  if (search.crear) return <ChessCreate onClose={() => go({})} onCreated={(torneo) => go({ torneo })} />;
  return <ChessLobby onOpen={(torneo) => go({ torneo })} onCreate={() => go({ crear: "1" })} />;
}
