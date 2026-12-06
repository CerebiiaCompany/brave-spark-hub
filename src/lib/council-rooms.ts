// Salas de muestra del Concejo Simulado (directorio, ficha, programación y debate).
import type { CouncilRoom } from "@/lib/council";

const AGENDA = ["Llamado a lista", "Lectura del proyecto", "Debate", "Votación", "Cierre"];

export const COUNCIL_ROOMS: CouncilRoom[] = [
  { id: "c1", code: "CS-CUC-014", name: "Sala Plenaria Cúcuta", type: "Concejo municipal", territory: "Cúcuta, Norte de Santander", access: "libre", capacity: 30, video: true,
    live: true, when: "En sesión ahora", members: 28, xp: 150, speakSecs: 180,
    admins: [{ n: "Carolina Pabón", cargo: "Coordinadora territorial" }, { n: "Jorge Leal", cargo: "Tutor de debate" }],
    taken: ["Presidente/a", "Ponente"],
    schedule: [
      { label: "Primer debate", when: "Sáb 28 nov · 9:00 AM", state: "Realizada" },
      { label: "Segundo debate y votación", when: "Hoy · en sesión", state: "En curso" },
      { label: "Rendición de cuentas", when: "Sáb 12 dic · 9:00 AM", state: "Programada" },
    ],
    bill: { title: "Proyecto de Acuerdo 014 — Presupuesto participativo juvenil", summary: "Destina el 5% del presupuesto de inversión a proyectos elegidos por jóvenes.", author: "Bancada Juvenil Norte", objective: "Aprobar o negar en segundo debate con argumentos fiscales y sociales.", duration: "45 min", rules: ["3 min por intervención", "1 réplica por bancada", "Votación nominal"], yes: 14, no: 6, abstain: 2 },
    agenda: AGENDA,
    bench: [
      { n: "Juan D. Ramírez", s: "A favor", t: "Con el 5% podemos financiar al menos 40 iniciativas juveniles al año." },
      { n: "Valentina Cruz", s: "Propuesta", t: "Propongo que cada proyecto tenga un informe público de ejecución." },
    ],
    seed: [
      { n: "Santiago Rojas", s: "A favor", t: "Los jóvenes necesitamos decidir sobre lo que nos afecta.", likes: 12 },
      { n: "Laura Méndez", s: "En contra", t: "Primero definamos mecanismos de control del gasto.", likes: 8 },
    ] },
  { id: "c2", code: "CS-CUC-015", name: "Comisión Primera", type: "Comisión de gobierno", territory: "Cúcuta, Norte de Santander", access: "aprobacion", capacity: 14,
    live: true, when: "En sesión ahora", members: 12, xp: 100, speakSecs: 120,
    admins: [{ n: "Jorge Leal", cargo: "Tutor de debate" }],
    taken: ["Presidente/a"],
    schedule: [
      { label: "Primer debate", when: "Hoy · en sesión", state: "En curso" },
      { label: "Ajuste del articulado", when: "Mié 9 dic · 4:00 PM", state: "Programada" },
    ],
    bill: { title: "Proyecto 015 — Veeduría juvenil de obras", summary: "Crea una veeduría juvenil que audita contratos de infraestructura.", author: "Laura Méndez", objective: "Primer debate: ajustar articulado.", duration: "30 min", rules: ["2 min por intervención", "Proposiciones por escrito"], yes: 5, no: 3, abstain: 1 },
    agenda: ["Instalación", "Ponencia", "Debate", "Votación", "Cierre"],
    bench: [
      { n: "Andrés Peña", s: "En contra", t: "La veeduría duplicaría funciones de la Contraloría municipal." },
      { n: "Camila Torres", s: "A favor", t: "Una veeduría juvenil acerca el control ciudadano a los barrios." },
    ],
    seed: [{ n: "Laura Méndez", s: "A favor", t: "Los jóvenes usamos las obras; debemos poder revisarlas.", likes: 6 }] },
  { id: "c3", code: "CS-FRO-022", name: "Cámara Binacional", type: "Congreso simulado", territory: "Frontera · Villa del Rosario", access: "aprobacion", capacity: 45,
    live: false, when: "Sábado 12 dic · 9:00 AM", members: 40, xp: 200, speakSecs: 240,
    admins: [{ n: "Carolina Pabón", cargo: "Coordinadora territorial" }, { n: "Ricardo Niño", cargo: "Mentor legislativo" }],
    taken: ["Presidente/a", "Secretario/a", "Ponente"],
    schedule: [
      { label: "Inducción y reparto de bancadas", when: "Jue 10 dic · 5:00 PM", state: "Programada" },
      { label: "Plenaria: debate y votación", when: "Sáb 12 dic · 9:00 AM", state: "Programada" },
    ],
    bill: { title: "Proyecto de Ley 22 — Empleo juvenil en frontera", summary: "Incentivos tributarios a empresas que contraten jóvenes de zonas de frontera.", author: "Bancada Frontera", objective: "Debate de control y votación en plenaria.", duration: "60 min", rules: ["4 min por intervención", "Moción de orden permitida"], yes: 0, no: 0, abstain: 0 },
    agenda: ["Llamado a lista", "Ponencia", "Debate", "Votación", "Cierre"], bench: [], seed: [] },
  { id: "c4", code: "CS-BOG-031", name: "Concejo Juvenil Bogotá", type: "Concejo municipal", territory: "Bogotá D.C.", access: "libre", capacity: 26,
    live: true, when: "En sesión ahora", members: 22, xp: 150, speakSecs: 150,
    admins: [{ n: "Marcela Quintero", cargo: "Coordinadora de sede" }],
    taken: ["Ponente"],
    schedule: [
      { label: "Debate único", when: "Hoy · en sesión", state: "En curso" },
      { label: "Seguimiento al acuerdo", when: "Vie 18 dic · 3:00 PM", state: "Programada" },
    ],
    bill: { title: "Proyecto de Acuerdo 031 — Rutas seguras al colegio", summary: "Crea corredores escolares con iluminación, ciclorrutas y acompañamiento comunitario.", author: "Bancada Territorio", objective: "Decidir si el proyecto se aprueba con metas medibles por localidad.", duration: "40 min", rules: ["2,5 min por intervención", "1 réplica por bancada", "Votación nominal"], yes: 11, no: 5, abstain: 2 },
    agenda: AGENDA,
    bench: [{ n: "Manuela Ríos", s: "A favor", t: "Tres de cada diez estudiantes caminan más de veinte minutos sin alumbrado." }],
    seed: [{ n: "David Salazar", s: "En contra", t: "Sin presupuesto de mantenimiento, los corredores se deterioran en un año.", likes: 5 }] },
  { id: "c5", code: "CS-ANT-008", name: "Asamblea Departamental Antioquia", type: "Asamblea departamental", territory: "Medellín, Antioquia", access: "aprobacion", capacity: 30,
    live: false, when: "Martes 15 dic · 4:00 PM", members: 26, xp: 180, speakSecs: 180,
    admins: [{ n: "Hernán Zapata", cargo: "Mentor de gobierno" }],
    taken: ["Presidente/a", "Veedor/a ciudadano"],
    schedule: [
      { label: "Lectura de la ordenanza", when: "Mar 15 dic · 4:00 PM", state: "Programada" },
      { label: "Debate y votación", when: "Jue 17 dic · 4:00 PM", state: "Programada" },
    ],
    bill: { title: "Ordenanza 08 — Conectividad para colegios rurales", summary: "Financia internet y equipos en sedes rurales con seguimiento de las comunidades.", author: "Bancada Independientes", objective: "Debatir la fuente de financiación y votar la ordenanza.", duration: "50 min", rules: ["3 min por intervención", "Proposiciones por escrito", "Votación nominal"], yes: 0, no: 0, abstain: 0 },
    agenda: AGENDA, bench: [], seed: [] },
  { id: "c6", code: "CS-BAQ-019", name: "Comisión de Presupuesto", type: "Comisión de gobierno", territory: "Barranquilla, Atlántico", access: "libre", capacity: 16,
    live: false, when: "Lunes 14 dic · 6:00 PM", members: 14, xp: 120, speakSecs: 120,
    admins: [{ n: "Paola Insignares", cargo: "Tutora de finanzas públicas" }],
    taken: [],
    schedule: [{ label: "Estudio del presupuesto 2027", when: "Lun 14 dic · 6:00 PM", state: "Programada" }],
    bill: { title: "Proyecto 019 — Presupuesto de cultura y deporte 2027", summary: "Distribuye la inversión entre escenarios deportivos, casas de cultura y becas.", author: "Mesa directiva", objective: "Priorizar partidas y votar el informe de comisión.", duration: "35 min", rules: ["2 min por intervención", "Cada cambio debe indicar su fuente"], yes: 0, no: 0, abstain: 0 },
    agenda: ["Instalación", "Ponencia", "Debate", "Votación", "Cierre"], bench: [], seed: [] },
  { id: "c7", code: "CS-CAL-027", name: "Cabildo Abierto Cali", type: "Cabildo abierto", territory: "Cali, Valle del Cauca", access: "aprobacion", capacity: 18,
    live: true, when: "En sesión ahora", members: 18, xp: 130, speakSecs: 120,
    admins: [{ n: "Yuliana Mosquera", cargo: "Coordinadora de participación" }],
    taken: ["Presidente/a", "Secretario/a", "Ponente", "Veedor/a ciudadano"],
    schedule: [
      { label: "Cabildo: espacio público", when: "Hoy · en sesión", state: "En curso" },
      { label: "Respuesta de la administración", when: "Sáb 19 dic · 10:00 AM", state: "Programada" },
    ],
    bill: { title: "Cabildo 027 — Recuperación de parques barriales", summary: "La ciudadanía propone prioridades para recuperar parques y canchas de barrio.", author: "Juntas de Acción Comunal", objective: "Escuchar a la comunidad y votar las tres prioridades.", duration: "40 min", rules: ["2 min por intervención", "Prioridad a voceros comunitarios"], yes: 9, no: 4, abstain: 1 },
    agenda: AGENDA,
    bench: [{ n: "Kevin Angulo", s: "A favor", t: "Un parque iluminado reduce los hurtos y devuelve la vida al barrio." }],
    seed: [{ n: "Tatiana Balanta", s: "Propuesta", t: "Que cada parque tenga un comité juvenil de cuidado.", likes: 7 }] },
];

/** Solicitudes de ingreso de muestra que esperan la decisión del administrador. */
export const SAMPLE_REQUESTS: import("@/lib/council").JoinRequest[] = [
  { id: "r1", roomId: "c2", n: "Sara Villamizar", role: "Secretario/a", note: "Quiero aprender a llevar el acta y el orden del día de una comisión." },
  { id: "r2", roomId: "c2", n: "Julián Carrillo", role: "Concejal", note: "Participo en la veeduría de mi barrio y quiero debatir el articulado." },
  { id: "r3", roomId: "c3", n: "Natalia Duarte", role: "Concejal", note: "Trabajo con jóvenes migrantes en Villa del Rosario." },
  { id: "r4", roomId: "c5", n: "Esteban Lozano", role: "Ponente", note: "Preparé una ponencia sobre conectividad rural para mi universidad." },
  { id: "r5", roomId: "c5", n: "Paula Rincón", role: "Presidente/a", note: "Me gustaría practicar la moderación de un debate." },
];
