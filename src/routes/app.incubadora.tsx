import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Check, Download, Plus, Trash2 } from "lucide-react";
import { incubatorStages } from "@/lib/data";
import { PageHeader, Panel, PrimaryBtn, GhostBtn, Chip, Bar } from "@/components/ui-kit";
import { useApp } from "@/lib/app-store";

export const Route = createFileRoute("/app/incubadora")({
  head: () => ({
    meta: [
      { title: "Incubadora Empresarial — Liderazgo Valiente" },
      { name: "description", content: "Crea y acompaña varios emprendimientos por etapas hasta el Demo Day." },
      { property: "og:title", content: "Incubadora Empresarial — Liderazgo Valiente" },
      { property: "og:description", content: "Crea y acompaña emprendimientos por etapas hasta el Demo Day." },
      { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Incubadora,
});

const canvas = ["Problema", "Cliente", "Propuesta de valor", "Canales", "Ingresos", "Costos"];
const categories = ["Emprendimiento", "Social", "Ambiental", "Tecnología", "Cultural"];
const mentors = [
  { n: "Andrés Silva", r: "Emprendedor · Retail", slot: "Mañana 4:00 PM" },
  { n: "Catalina Ortiz", r: "Finanzas · Banca", slot: "Jue 11:00 AM" },
  { n: "Felipe Duarte", r: "Marketing digital", slot: "Vie 3:00 PM" },
];
// Entregable que se pide para aprobar cada etapa.
const deliverables = [
  "Describe el problema y a quién afecta.",
  "¿Con cuántas personas validaste la idea y qué aprendiste?",
  "Describe tu prototipo o primera versión.",
  "Completa los 6 bloques del modelo de negocio y resume cómo ganarás dinero o sostendrás el proyecto.",
  "Resultados del piloto: usuarios, ventas o aprendizajes.",
  "Resume tu pitch final para el Demo Day.",
];
const LAST = incubatorStages.length;

type Project = { id: string; name: string; category: string; pitch: string; stage: number; canvas: Record<string, string>; evidence: Record<number, string>; mentors: string[] };

async function downloadReport(p: Project) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF();
  let y = 20;
  const line = (t: string, size = 11, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(size);
    for (const l of doc.splitTextToSize(t, 170) as string[]) { if (y > 280) { doc.addPage(); y = 20; } doc.text(l, 20, y); y += size * 0.5 + 1; }
    y += 3;
  };
  line(p.name, 18, true);
  line(`${p.category} · Etapa: ${incubatorStages[p.stage] ?? "Graduado"}`);
  line(p.pitch || "Sin descripción");
  line("Modelo de negocio", 14, true);
  canvas.forEach((c) => { line(c, 11, true); line(p.canvas[c]?.trim() || "Pendiente"); });
  line("Avance por etapas", 14, true);
  incubatorStages.forEach((s, i) => { line(`${i + 1}. ${s}`, 11, true); line(p.evidence[i]?.trim() || "Pendiente"); });
  doc.save(`informe-${p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`);
}

function Incubadora() {
  const app = useApp();
  const [projects, setProjects] = useState<Project[]>([
    { id: "p1", name: "CaféBinacional", category: "Emprendimiento", pitch: "Café de origen de la frontera vendido en línea.", stage: 2, canvas: {}, mentors: [],
      evidence: { 0: "Los pequeños caficultores de la frontera venden su café sin marca y a bajo precio.", 1: "Entrevistamos a 15 caficultores y 30 compradores: pagarían más por café con origen certificado." } },
    { id: "p2", name: "Recicla Frontera", category: "Ambiental", pitch: "Puntos de reciclaje que pagan con bonos.", stage: 0, canvas: {}, evidence: {}, mentors: [] },
  ]);
  const [sel, setSel] = useState("p1");
  const [form, setForm] = useState<{ name: string; category: string; pitch: string } | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const p = projects.find((x) => x.id === sel) ?? projects[0];
  const update = (patch: Partial<Project>) => setProjects(projects.map((x) => (x.id === p!.id ? { ...x, ...patch } : x)));

  const create = () => {
    if (!form) return;
    const name = form.name.trim();
    if (name.length < 3) { toast.error("Ponle un nombre de al menos 3 letras"); return; }
    if (projects.some((x) => x.name.toLowerCase() === name.toLowerCase())) { toast.error("Ya tienes un proyecto con ese nombre"); return; }
    if (form.pitch.trim().length < 15) { toast.error("Describe tu idea en al menos 15 caracteres"); return; }
    const np: Project = { id: crypto.randomUUID(), name, category: form.category, pitch: form.pitch.trim(), stage: 0, canvas: {}, evidence: {}, mentors: [] };
    setProjects([...projects, np]); setSel(np.id); setForm(null); setConfirmDel(false);
    app.gain(50, `Proyecto creado en la Incubadora: ${name}`);
  };

  const canvasFilled = p ? canvas.filter((c) => (p.canvas[c] ?? "").trim().length >= 5).length : 0;
  const evidence = p ? (p.evidence[p.stage] ?? "") : "";
  const blockers = !p || p.stage >= LAST ? [] : [
    ...(evidence.trim().length < 20 ? ["Escribe el entregable de la etapa (mínimo 20 caracteres)"] : []),
    ...(p.stage === 3 && canvasFilled < canvas.length ? [`Completa el modelo de negocio (${canvasFilled}/${canvas.length} bloques)`] : []),
  ];
  const advance = () => {
    if (!p || p.stage >= LAST) return;
    if (blockers.length) { toast.error(blockers[0]!); return; }
    const stageName = incubatorStages[p.stage]!;
    update({ stage: p.stage + 1 });
    app.gain(200, `${p.name}: etapa "${stageName}" aprobada`);
    if (p.stage + 1 === LAST) toast.success("🎉 ¡Tu proyecto se graduó de la Incubadora!");
  };

  return (
    <div>
      <PageHeader eyebrow="Incubadora" title="Mis emprendimientos" desc="Crea varios proyectos y llévalos etapa por etapa hasta el Demo Day. Cada etapa se aprueba con un entregable."
        action={<PrimaryBtn className="w-full sm:w-auto" onClick={() => setForm({ name: "", category: categories[0]!, pitch: "" })}><Plus className="h-4 w-4" />Nuevo proyecto</PrimaryBtn>} />

      {form && (
        <Panel className="mb-6 border-primary">
          <h3 className="font-bold">Nuevo proyecto</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <input aria-label="Nombre del proyecto" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nombre del proyecto" className="min-h-11 rounded-xl border bg-background px-3 py-2.5 text-sm" />
            <select aria-label="Categoría" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="min-h-11 rounded-xl border bg-background px-3 py-2.5 text-sm">
              {categories.map((c) => <option key={c}>{c}</option>)}
            </select>
            <textarea aria-label="Idea en una frase" value={form.pitch} onChange={(e) => setForm({ ...form, pitch: e.target.value })} placeholder="Describe tu idea en una frase (mínimo 15 caracteres)" className="h-20 rounded-xl border bg-background px-3 py-2.5 text-sm sm:col-span-2" />
          </div>
          <div className="mt-4 flex gap-2"><PrimaryBtn onClick={create}>Crear</PrimaryBtn><GhostBtn onClick={() => setForm(null)}>Cancelar</GhostBtn></div>
        </Panel>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((x) => (
          <button key={x.id} onClick={() => { setSel(x.id); setConfirmDel(false); }} className={`rounded-2xl border p-4 text-left transition ${x.id === p?.id ? "border-primary bg-accent ring-2 ring-primary/30" : "bg-card hover:bg-accent/50"}`}>
            <div className="flex items-center justify-between gap-2"><Chip>{x.category}</Chip><span className="text-xs font-semibold text-muted-foreground">{incubatorStages[x.stage] ?? "🎓 Graduado"}</span></div>
            <p className="mt-3 truncate font-bold">{x.name}</p>
            <p className="line-clamp-1 text-xs text-muted-foreground">{x.pitch || "Sin descripción"}</p>
            <Bar value={(x.stage / LAST) * 100} className="mt-3" />
          </button>
        ))}
      </div>

      {p ? (<>
        <Panel className="mt-6">
          <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <h2 className="truncate text-xl font-bold">{p.name}</h2>
            {confirmDel
              ? <div className="flex gap-2"><GhostBtn onClick={() => setConfirmDel(false)}>Cancelar</GhostBtn><button onClick={() => { setProjects(projects.filter((x) => x.id !== p.id)); setConfirmDel(false); toast("Proyecto eliminado"); }} className="min-h-11 rounded-xl bg-destructive px-4 text-sm font-semibold text-primary-foreground">Eliminar</button></div>
              : <button onClick={() => setConfirmDel(true)} className="grid h-11 w-11 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-destructive" aria-label="Eliminar proyecto"><Trash2 className="h-4 w-4" /></button>}
          </div>
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0 md:grid-cols-6">
            {incubatorStages.map((s, i) => (
              <div key={s} className="w-28 shrink-0 snap-start text-center sm:w-auto">
                <div className={`mx-auto grid h-10 w-10 place-items-center rounded-full text-sm font-bold ${i < p.stage ? "bg-success text-primary-foreground" : i === p.stage ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
                  {i < p.stage ? <Check className="h-4 w-4" /> : i + 1}
                </div>
                <p className={`mt-2 text-xs font-semibold ${i === p.stage ? "text-primary" : "text-muted-foreground"}`}>{s}</p>
              </div>
            ))}
          </div>
          {p.stage < LAST ? (
            <div className="mt-5 rounded-xl bg-secondary p-4">
              <label htmlFor="entregable" className="text-sm font-bold">Entregable de la etapa «{incubatorStages[p.stage]}»</label>
              <p className="mt-1 text-sm text-muted-foreground">{deliverables[p.stage]}</p>
              <textarea id="entregable" value={evidence} onChange={(e) => update({ evidence: { ...p.evidence, [p.stage]: e.target.value } })} className="mt-3 h-24 w-full rounded-xl border bg-background p-3 text-sm" placeholder="Escribe aquí tu avance..." />
              {blockers.length > 0 && <ul className="mt-2 space-y-1 text-xs text-muted-foreground">{blockers.map((b) => <li key={b}>• {b}</li>)}</ul>}
              <PrimaryBtn className="mt-3 w-full sm:w-auto" disabled={blockers.length > 0} onClick={advance}>Aprobar etapa: {incubatorStages[p.stage]} · +200 XP</PrimaryBtn>
            </div>
          ) : (
            <div className="mt-5 rounded-xl border border-success/40 bg-success/10 p-4"><p className="font-bold">🎓 Proyecto graduado</p><p className="mt-1 text-sm text-muted-foreground">Completaste las 6 etapas. Descarga el informe y preséntalo a los aliados.</p></div>
          )}
        </Panel>
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <Panel>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><h3 className="font-bold">Modelo de negocio <span className="text-sm font-normal text-muted-foreground">· {canvasFilled}/{canvas.length}</span></h3><GhostBtn aria-label="Descargar informe en PDF" title="Descargar informe en PDF" onClick={() => { void downloadReport(p).then(() => toast.success("Informe descargado")); }}><Download className="h-4 w-4" /><span className="hidden sm:inline">Informe PDF</span></GhostBtn></div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-3">
              {canvas.map((c) => (
                <div key={c} className={`rounded-xl border p-4 ${(p.canvas[c] ?? "").trim().length >= 5 ? "border-success/50" : "border-dashed"}`}>
                  <p className="text-xs font-semibold uppercase text-primary">{c}</p>
                  <textarea aria-label={c} value={p.canvas[c] ?? ""} onChange={(e) => update({ canvas: { ...p.canvas, [c]: e.target.value } })} className="mt-2 h-16 w-full resize-none bg-transparent text-sm outline-hidden" placeholder="Escribe aquí..." />
                </div>
              ))}
            </div>
          </Panel>
          <Panel>
            <h3 className="font-bold">Mentores disponibles</h3>
            <div className="mt-4 space-y-3">
              {mentors.map((m) => { const booked = p.mentors.includes(m.n); return (
                <div key={m.n} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl bg-secondary p-3">
                  <div className="min-w-0"><p className="truncate text-sm font-semibold">{m.n}</p><p className="text-xs text-muted-foreground">{m.r} · {m.slot}</p></div>
                  <button onClick={() => { if (booked) { update({ mentors: p.mentors.filter((x) => x !== m.n) }); toast("Mentoría cancelada"); } else { update({ mentors: [...p.mentors, m.n] }); app.note(`Mentoría con ${m.n} (${m.slot}) para ${p.name}`); toast.success(`Mentoría agendada: ${m.slot}`); } }} className={`min-h-11 shrink-0 px-2 text-sm font-semibold ${booked ? "text-success" : "text-primary"}`}>{booked ? "✓ Agendada" : "Agendar"}</button>
                </div>
              ); })}
            </div>
          </Panel>
        </div>
      </>) : <Panel className="mt-6 text-center text-muted-foreground">Crea tu primer proyecto para empezar.</Panel>}
    </div>
  );
}
