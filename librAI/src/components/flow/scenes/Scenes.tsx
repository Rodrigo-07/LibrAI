import type { ReactNode } from "react";

// Cenas ilustradas das rotinas: a mesma criança, na mesma casa, no momento em
// que ela usa o sinal para falar com a família. Cada cena junta um cômodo,
// as pessoas e um objeto em destaque. Desenhadas em SVG com a paleta da LibrAI.

const C = {
  wall: "#fff4e0", floor: "#f3dcb8", table: "#b9784a", tableDark: "#8f5833",
  skin: "#c68a5e", hair: "#3b2a20", shirt: "#f5be3a", pants: "#1d458d", shoe: "#2a2a2a",
  blue: "#1d458d", water: "#7cc3f0", plate: "#ffffff", plateRim: "#c6d7ea",
  food: "#e5733a", green: "#68b36b", red: "#d9534f", pink: "#e0607e",
  night: "#2c3e75", nightFloor: "#55618f", tile: "#e3f2fb",
};

// ---------- Pessoas ----------
type Arms = "down" | "eat" | "up" | "belly" | "hold" | "head" | "cross" | "pray" | "wave" | "point" | "reach" | "knee" | "hug" | "wash";
// Expressões exageradas de propósito: a criança surda lê a emoção pelo rosto,
// então sobrancelhas, olhos e boca mudam juntos e cada emoção tem um sinal extra
// (lágrimas, gota de suor, veia de raiva, bochechas azuis de frio).
type Face = "smile" | "happy" | "sad" | "open" | "scared" | "sleepy" | "closed" | "cry" | "angry" | "cold";

const INK = "#2b1d16", MOUTH = "#7a2e2e", TONGUE = "#e8707a";

// O rosto é desenhado em coordenadas locais (0, 0 no centro da cabeça de raio 18)
// e escalado com s para cabeças menores, como a dos adultos.
function FaceArt({ face, cx = 100, cy = 48, s = 1 }: { face: Face; cx?: number; cy?: number; s?: number }) {
  const line = { stroke: INK, strokeWidth: 2.2, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const both = (draw: (m: 1 | -1) => ReactNode) => <>{draw(-1)}{draw(1)}</>;
  // Olho de bolinha com brilho, usado nas expressões calmas.
  const dot = (m: number, r = 2.5) => <><circle cx={m * 6.5} cy={-1} r={r} fill={INK} /><circle cx={m * 6.5 + 0.8} cy={-1.9} r={r * 0.32} fill="#fff" /></>;

  const brows: Partial<Record<Face, ReactNode>> = {
    smile: both(m => <path key={m} d={`M${m * 10} -7.5 Q${m * 6.5} -10 ${m * 3} -8`} {...line} strokeWidth={1.8} />),
    closed: both(m => <path key={m} d={`M${m * 10} -7 Q${m * 6.5} -9.5 ${m * 3} -7.5`} {...line} strokeWidth={1.8} />),
    happy: both(m => <path key={m} d={`M${m * 10.5} -9 Q${m * 6.5} -13.5 ${m * 2.5} -10`} {...line} />),
    open: both(m => <path key={m} d={`M${m * 10.5} -10 Q${m * 6.5} -15 ${m * 2.5} -11`} {...line} />),
    // Tristeza e medo: a ponta de dentro da sobrancelha sobe.
    sad: both(m => <path key={m} d={`M${m * 11} -5 Q${m * 7} -6.5 ${m * 3} -11`} {...line} strokeWidth={2.4} />),
    cry: both(m => <path key={m} d={`M${m * 11} -5 Q${m * 7} -6.5 ${m * 3} -11.5`} {...line} strokeWidth={2.4} />),
    cold: both(m => <path key={m} d={`M${m * 11} -6 L${m * 3} -10`} {...line} />),
    scared: both(m => <path key={m} d={`M${m * 11.5} -9 Q${m * 8} -14.5 ${m * 3} -12.5`} {...line} strokeWidth={2.4} />),
    // Raiva: a ponta de dentro desce e as sobrancelhas quase se encontram.
    angry: both(m => <path key={m} d={`M${m * 11.5} -10.5 L${m * 2} -4.5`} {...line} strokeWidth={3} />),
  };

  const eyes: Record<Face, ReactNode> = {
    smile: both(m => <g key={m}>{dot(m)}</g>),
    // Olhos fechados em arco para cima: sorriso que chega aos olhos.
    happy: both(m => <path key={m} d={`M${m * 10} 0.5 Q${m * 6.5} -5.5 ${m * 3} 0.5`} {...line} strokeWidth={2.6} />),
    closed: both(m => <path key={m} d={`M${m * 10} -1.5 Q${m * 6.5} 2 ${m * 3} -1.5`} {...line} />),
    sleepy: both(m => <g key={m}><path d={`M${m * 10.5} -1.5 H${m * 2.5}`} {...line} /><path d={`M${m * 9} -1.5 A2.5 2.5 0 0 0 ${m * 4} -1.5 Z`} fill={INK} /></g>),
    // Olhos grandes e molhados, com a pálpebra caída para fora.
    sad: both(m => <g key={m}>{dot(m, 3)}<path d={`M${m * 11} -1.5 L${m * 3.5} -4.5`} {...line} strokeWidth={1.8} /></g>),
    // Choro: olhos espremidos em > <.
    cry: both(m => <path key={m} d={`M${m * 10.5} -4.5 L${m * 3.5} -1 L${m * 10.5} 2.5`} {...line} strokeWidth={2.6} />),
    open: both(m => <g key={m}><circle cx={m * 6.5} cy={-1.5} r={3.8} fill="#fff" stroke={INK} strokeWidth={1.2} /><circle cx={m * 6.5} cy={-1.5} r={2} fill={INK} /></g>),
    // Medo: olhos arregalados com pupilas minúsculas.
    scared: both(m => <g key={m}><circle cx={m * 6.5} cy={-1.5} r={4.6} fill="#fff" stroke={INK} strokeWidth={1.3} /><circle cx={m * 6.5} cy={-1.5} r={1.3} fill={INK} /></g>),
    angry: both(m => <g key={m}><circle cx={m * 6.5} cy={-0.5} r={2.6} fill={INK} /><path d={`M${m * 11} -4 L${m * 2.5} -1`} {...line} strokeWidth={2.4} /></g>),
    cold: both(m => <path key={m} d={`M${m * 10} -3.5 L${m * 4} -1 L${m * 10} 1.5`} {...line} />),
  };

  const mouth: Record<Face, ReactNode> = {
    smile: <path d="M-6.5 6.5 Q0 13 6.5 6.5" {...line} stroke={MOUTH} />,
    closed: <path d="M-6 7 Q0 12 6 7" {...line} stroke={MOUTH} />,
    // Riso aberto, com dentes e língua.
    happy: <g><path d="M-9 4.5 Q0 20 9 4.5 Z" fill={MOUTH} /><path d="M-8 5.2 H8 L7.3 7.2 H-7.3 Z" fill="#fff" /><ellipse cx="0" cy="12" rx="4" ry="2.4" fill={TONGUE} /></g>,
    // Boca bem virada para baixo, com o queixo tremendo.
    sad: <path d="M-8 13 Q-4 5.5 0 6.5 Q4 5.5 8 13" {...line} stroke={MOUTH} strokeWidth={2.6} />,
    // Berreiro: boca aberta para baixo.
    cry: <g><path d="M-8.5 14 Q-8 4.5 0 4.5 Q8 4.5 8.5 14 Q0 10.5 -8.5 14 Z" fill={MOUTH} /><path d="M-4.5 6.2 Q0 5.2 4.5 6.2" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinecap="round" /></g>,
    open: <ellipse cx="0" cy="9" rx="3.6" ry="4.6" fill={MOUTH} />,
    // Medo: dentes cerrados com a boca tremida.
    scared: <g><rect x="-7.5" y="5" width="15" height="7.5" rx="3" fill="#fff" stroke={MOUTH} strokeWidth="1.6" /><path d="M-7.5 8.75 q1.875 -2.2 3.75 0 t3.75 0 t3.75 0 t3.75 0" stroke={MOUTH} strokeWidth="1.3" fill="none" /></g>,
    // Raiva: dentes trincados, cantos da boca para baixo.
    angry: <g><path d="M-8 12 Q-8 6 0 6 Q8 6 8 12 Z" fill="#fff" stroke={MOUTH} strokeWidth="1.8" strokeLinejoin="round" /><path d="M-7.6 9.5 H7.6 M-3 6.4 V11.8 M3 6.4 V11.8" stroke={MOUTH} strokeWidth="1.1" /></g>,
    sleepy: <ellipse cx="0" cy="9" rx="4.5" ry="5" fill={MOUTH} />,
    // Frio: dentes batendo.
    cold: <g><rect x="-7" y="5.5" width="14" height="6" rx="2" fill="#fff" stroke={MOUTH} strokeWidth="1.6" /><path d="M-7 8.5 l1.75 -2 l1.75 2 l1.75 -2 l1.75 2 l1.75 -2 l1.75 2 l1.75 -2 l1.75 2" stroke={MOUTH} strokeWidth="1.1" fill="none" strokeLinejoin="round" /></g>,
  };

  const cheek = face === "angry" ? { fill: C.red, opacity: 0.55, r: 4 }
    : face === "cold" ? { fill: "#6fb6ec", opacity: 0.65, r: 3.6 }
    : face === "happy" ? { fill: "#ec7f73", opacity: 0.7, r: 3.8 }
    : face === "scared" ? null
    : { fill: "#e8907a", opacity: 0.5, r: 3.2 };

  return (
    <g transform={`translate(${cx} ${cy}) scale(${s})`}>
      {cheek && both(m => <circle key={m} cx={m * 11.5} cy={5} r={cheek.r} fill={cheek.fill} opacity={cheek.opacity} />)}
      {brows[face]}
      {eyes[face]}
      {mouth[face]}
      {face === "sad" && <path d="M-7 3 q-2.2 3.6 0 5 q2.2 -1.4 0 -5 Z" fill={C.water} stroke="#3f8fcf" strokeWidth="0.6" />}
      {face === "cry" && <>
        {both(m => <path key={m} d={`M${m * 7} 2 q${m * 1.5} 6 ${m * 0.5} 14`} stroke={C.water} strokeWidth="3.4" fill="none" strokeLinecap="round" opacity=".95" />)}
        {both(m => <path key={`d${m}`} d={`M${m * 15} -3 q${m * 2.6} 4 0 5.4 q${m * -2.6} -1.4 0 -5.4 Z`} fill={C.water} />)}
      </>}
      {face === "scared" && <>
        <path d="M14.5 -10 q-3 4.5 0 6 q3 -1.5 0 -6 Z" fill={C.water} stroke="#3f8fcf" strokeWidth="0.6" />
      </>}
      {face === "angry" && (
        <path d="M11 -17 q2.5 2.5 5 0 M11 -17 q2.5 -2.5 5 0 M13.5 -19.5 q-2.5 2.5 0 5 M13.5 -19.5 q2.5 2.5 0 5"
          stroke={C.red} strokeWidth="2.2" fill="none" strokeLinecap="round" transform="translate(20 -18) scale(1.5) translate(-13.5 -17)" />
      )}
    </g>
  );
}

interface ChildProps {
  x?: number; y?: number; arms?: Arms; face?: Face; legs?: boolean;
  shirt?: string; skin?: string; hair?: string; puffs?: boolean; children?: ReactNode;
}

// A criança é desenhada em torno de x = 100 e deslocada para a posição pedida.
function Child({ x = 100, y = 0, arms = "down", face = "smile", legs = true, shirt = C.shirt, skin = C.skin, hair = C.hair, puffs = false, children }: ChildProps) {
  const arm = (d: string) => <path d={d} stroke={skin} strokeWidth="8" strokeLinecap="round" fill="none" />;
  const armPaths: Record<Arms, ReactNode> = {
    down: <>{arm("M82 76 L76 100")}{arm("M118 76 L124 100")}</>,
    eat: <>{arm("M82 76 L76 100")}{arm("M118 76 Q126 72 108 62")}</>,
    up: <>{arm("M82 74 L70 48")}{arm("M118 74 L130 48")}</>,
    belly: <>{arm("M82 76 Q82 94 98 90")}{arm("M118 76 Q118 94 102 90")}</>,
    hold: <>{arm("M82 76 L76 100")}{arm("M118 76 Q130 80 126 66")}</>,
    head: <>{arm("M82 76 L76 100")}{arm("M118 74 Q134 56 116 36")}</>,
    cross: <>{arm("M82 76 Q94 94 114 84")}{arm("M118 76 Q106 94 86 84")}</>,
    pray: <>{arm("M82 76 Q88 90 98 74")}{arm("M118 76 Q112 90 102 74")}</>,
    wave: <>{arm("M82 76 L76 100")}{arm("M118 74 Q134 62 130 42")}</>,
    point: <>{arm("M82 76 L76 100")}{arm("M118 76 L144 72")}</>,
    reach: <>{arm("M82 76 L76 100")}{arm("M116 72 L124 30")}</>,
    knee: <>{arm("M82 76 Q74 96 90 112")}{arm("M118 76 L124 100")}</>,
    hug: <>{arm("M82 76 L78 98")}</>,
    wash: <>{arm("M82 76 Q72 66 86 56")}{arm("M118 76 Q128 66 114 56")}</>,
  };
  return (
    <g transform={`translate(${x - 100} ${y})`}>
      {legs && <>
        <rect x="87" y="98" width="10" height="30" rx="4" fill={C.pants} />
        <rect x="103" y="98" width="10" height="30" rx="4" fill={C.pants} />
        <ellipse cx="91" cy="129" rx="7" ry="3.5" fill={C.shoe} />
        <ellipse cx="109" cy="129" rx="7" ry="3.5" fill={C.shoe} />
      </>}
      <rect x="80" y="70" width="40" height="36" rx="12" fill={shirt} />
      <rect x="80" y="96" width="40" height="6" fill="#000" opacity=".12" />
      {armPaths[arms]}
      {puffs && <><circle cx="80" cy="34" r="9" fill={hair} /><circle cx="120" cy="34" r="9" fill={hair} /></>}
      <circle cx="100" cy="48" r="18" fill={skin} />
      <path d="M82 46 Q84 26 100 28 Q118 26 118 46 Q110 34 100 36 Q90 34 82 46 Z" fill={hair} />
      <FaceArt face={face} cy={50} />
      {children}
    </g>
  );
}

type Who = "mae" | "pai" | "avo";
const people: Record<Who, { skin: string; hair: string; clothes: string }> = {
  mae: {skin: "#a8714c", hair: "#2a1d15", clothes: C.pink},
  pai: {skin: "#8a5a3c", hair: "#1e1510", clothes: C.blue},
  avo: {skin: "#d9a47c", hair: "#d7d7d7", clothes: "#7fb38a"},
};
type AdultArms = "down" | "wave" | "serve" | "cradle" | "hug";

// Adulto, também desenhado em torno de x = 100: cabeça no alto, pés no chão.
function Adult({ who = "mae", x = 100, y = 0, arms = "down", face = "smile" }: { who?: Who; x?: number; y?: number; arms?: AdultArms; face?: Face }) {
  const p = people[who];
  const arm = (d: string) => <path d={d} stroke={p.skin} strokeWidth="8" strokeLinecap="round" fill="none" />;
  const armPaths: Record<AdultArms, ReactNode> = {
    down: <>{arm("M86 48 L80 86")}{arm("M114 48 L120 86")}</>,
    wave: <>{arm("M86 48 L80 86")}{arm("M114 46 Q132 36 128 14")}</>,
    serve: <>{arm("M86 50 Q70 60 58 72")}{arm("M114 48 L120 86")}</>,
    cradle: <>{arm("M86 50 Q84 72 104 72")}{arm("M114 50 Q118 70 96 76")}</>,
    hug: <>{arm("M114 48 L120 86")}</>,
  };
  return (
    <g transform={`translate(${x - 100} ${y})`}>
      <rect x="89" y="96" width="10" height="34" rx="4" fill={who === "pai" ? "#3b3b3b" : "#5a3d6b"} />
      <rect x="101" y="96" width="10" height="34" rx="4" fill={who === "pai" ? "#3b3b3b" : "#5a3d6b"} />
      <ellipse cx="93" cy="131" rx="7" ry="3.5" fill={C.shoe} />
      <ellipse cx="107" cy="131" rx="7" ry="3.5" fill={C.shoe} />
      {who === "mae" && <path d="M86 40 Q100 36 114 40 L122 104 L78 104 Z" fill={p.clothes} />}
      {who !== "mae" && <rect x="84" y="40" width="32" height="62" rx="12" fill={p.clothes} />}
      {who === "mae" && <path d="M86 18 Q86 4 100 4 Q114 4 114 18 L116 46 L84 46 Z" fill={p.hair} />}
      {armPaths[arms]}
      <circle cx="100" cy="24" r="14" fill={p.skin} />
      {who === "mae" && <path d="M86 24 Q86 8 100 9 Q114 8 114 24 Q108 14 100 15 Q92 14 86 24 Z" fill={p.hair} />}
      {who === "pai" && <path d="M86 22 Q86 8 100 9 Q114 8 114 22 Q108 15 100 16 Q92 15 86 22 Z" fill={p.hair} />}
      {who === "avo" && <>
        <circle cx="100" cy="8" r="7" fill={p.hair} />
        <path d="M86 24 Q86 9 100 10 Q114 9 114 24 Q108 15 100 16 Q92 15 86 24 Z" fill={p.hair} />
        <circle cx="95" cy="24" r="4" fill="none" stroke="#6b6b6b" strokeWidth="1.2" />
        <circle cx="105" cy="24" r="4" fill="none" stroke="#6b6b6b" strokeWidth="1.2" />
      </>}
      <FaceArt face={face} cy={25} s={0.8} />
    </g>
  );
}

// ---------- Cômodos ----------
function Kitchen({ children }: { children: ReactNode }) {
  return (
    <>
      <rect width="200" height="150" fill={C.wall} />
      <rect x="138" y="14" width="44" height="34" rx="4" fill="#cfe7fb" stroke="#fff" strokeWidth="3" />
      <line x1="160" y1="14" x2="160" y2="48" stroke="#fff" strokeWidth="3" />
      <line x1="60" y1="0" x2="60" y2="12" stroke="#8a8a8a" strokeWidth="1.5" />
      <path d="M48 20 Q60 6 72 20 Z" fill={C.blue} />
      <rect y="118" width="200" height="32" fill={C.floor} />
      {children}
    </>
  );
}

function Bedroom({ view = "sun", children }: { view?: "sun" | "moon" | "snow"; children: ReactNode }) {
  const dark = view === "moon";
  return (
    <>
      <rect width="200" height="150" fill={dark ? C.night : "#fdeedd"} />
      <rect x="140" y="12" width="44" height="38" rx="4" fill={dark ? "#14214a" : view === "snow" ? "#dfe9f3" : "#cfe7fb"} stroke={dark ? "#8f9bc7" : "#fff"} strokeWidth="3" />
      <line x1="162" y1="12" x2="162" y2="50" stroke={dark ? "#8f9bc7" : "#fff"} strokeWidth="3" />
      {view === "sun" && <circle cx="174" cy="26" r="7" fill="#ffd66b" />}
      {view === "moon" && <><path d="M176 20 a9 9 0 1 0 6 14 a7 7 0 1 1 -6 -14 Z" fill="#ffe9a3" /><circle cx="148" cy="22" r="1.2" fill="#fff" /><circle cx="154" cy="38" r="1" fill="#fff" /></>}
      {view === "snow" && [[146, 20], [154, 34], [168, 22], [176, 40], [150, 44], [172, 30]].map(([sx, sy]) => <circle key={sx * sy} cx={sx} cy={sy} r="1.8" fill="#fff" />)}
      <rect y="118" width="200" height="32" fill={dark ? C.nightFloor : C.floor} />
      {children}
    </>
  );
}

function Bathroom({ children }: { children: ReactNode }) {
  return (
    <>
      <rect width="200" height="150" fill={C.tile} />
      {[20, 40, 60, 80, 100].map(ty => <line key={ty} x1="0" y1={ty} x2="200" y2={ty} stroke="#fff" strokeWidth="1.5" />)}
      {[25, 50, 75, 100, 125, 150, 175].map(tx => <line key={tx} x1={tx} y1="0" x2={tx} y2="118" stroke="#fff" strokeWidth="1.5" />)}
      <rect y="118" width="200" height="32" fill="#cfe3ef" />
      {children}
    </>
  );
}

function Living({ children }: { children: ReactNode }) {
  return (
    <>
      <rect width="200" height="150" fill="#eef7e8" />
      <rect x="24" y="16" width="30" height="24" rx="3" fill="#fff" stroke={C.tableDark} strokeWidth="2.5" />
      <path d="M28 36 L36 26 L42 32 L46 28 L52 36 Z" fill={C.green} />
      <rect y="118" width="200" height="32" fill={C.floor} />
      <ellipse cx="100" cy="134" rx="80" ry="9" fill="#e9b7c4" opacity=".7" />
      {children}
    </>
  );
}

function Outdoors({ children }: { children: ReactNode }) {
  return (
    <>
      <rect width="200" height="150" fill="#cfe9fb" />
      <circle cx="176" cy="20" r="10" fill="#ffd66b" />
      <path d="M20 26 q6 -10 16 -4 q8 -6 14 2 q8 0 6 8 h-38 q-6 -4 2 -6 Z" fill="#fff" />
      <rect y="116" width="200" height="34" fill="#9fd48a" />
      {children}
    </>
  );
}

function Classroom({ children }: { children: ReactNode }) {
  return (
    <>
      <rect width="200" height="150" fill="#fff8e6" />
      <rect x="20" y="12" width="90" height="44" rx="3" fill="#2f6b4f" stroke={C.tableDark} strokeWidth="3" />
      <text x="32" y="42" fontSize="18" fill="#fff" fontFamily="sans-serif" fontWeight="700">A B C</text>
      <rect y="118" width="200" height="32" fill={C.floor} />
      {children}
    </>
  );
}

// ---------- Objetos ----------
function Table({ children }: { children?: ReactNode }) {
  return (
    <>
      <rect x="20" y="100" width="160" height="10" rx="3" fill={C.table} />
      <rect x="32" y="110" width="7" height="30" fill={C.tableDark} />
      <rect x="161" y="110" width="7" height="30" fill={C.tableDark} />
      {children}
    </>
  );
}

const Plate = ({ x, y = 98, food = true, empty = false }: { x: number; y?: number; food?: boolean; empty?: boolean }) => (
  <g>
    <ellipse cx={x} cy={y} rx="20" ry="5" fill={C.plate} stroke={C.plateRim} strokeWidth="1.5" />
    {food && !empty && <><ellipse cx={x - 5} cy={y - 3} rx="7" ry="4" fill={C.food} /><ellipse cx={x + 6} cy={y - 3} rx="6" ry="3.5" fill={C.green} /></>}
    {empty && <><circle cx={x - 6} cy={y - 1} r="1" fill={C.food} /><circle cx={x + 4} cy={y} r="1" fill={C.food} /></>}
  </g>
);

const Glass = ({ x, y = 98, fill = C.water }: { x: number; y?: number; fill?: string }) => (
  <g>
    <path d={`M${x - 7} ${y - 22} L${x + 7} ${y - 22} L${x + 5} ${y} L${x - 5} ${y} Z`} fill="#eef7ff" stroke="#9cc6e6" strokeWidth="1.5" />
    <path d={`M${x - 6} ${y - 15} L${x + 6} ${y - 15} L${x + 5} ${y - 1} L${x - 5} ${y - 1} Z`} fill={fill} />
  </g>
);

const Spoon = ({ x, y }: { x: number; y: number }) => (
  <g><line x1={x} y1={y} x2={x + 12} y2={y + 12} stroke="#9aa3ad" strokeWidth="2.5" strokeLinecap="round" /><ellipse cx={x} cy={y} rx="4" ry="3" fill="#9aa3ad" /></g>
);

const Bubble = ({ x, y, children }: { x: number; y: number; children: ReactNode }) => (
  <g>
    <circle cx={x - 22} cy={y + 24} r="3" fill="#fff" stroke={C.plateRim} />
    <circle cx={x - 14} cy={y + 16} r="5" fill="#fff" stroke={C.plateRim} />
    <ellipse cx={x} cy={y} rx="24" ry="16" fill="#fff" stroke={C.plateRim} strokeWidth="1.5" />
    {children}
  </g>
);

const Heart = ({ x, y, s = 1, color = C.red }: { x: number; y: number; s?: number; color?: string }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 4 C-8 -4 -10 -10 -5 -12 C-2 -13 0 -10 0 -8 C0 -10 2 -13 5 -12 C10 -10 8 -4 0 4 Z" fill={color} />
);

const Zzz = ({ x, y, color = "#fff" }: { x: number; y: number; color?: string }) => (
  <text x={x} y={y} fontSize="14" fontWeight="700" fill={color} fontFamily="sans-serif">Z<tspan fontSize="11" dy="-6">z</tspan><tspan fontSize="8" dy="-5">z</tspan></text>
);

const Pain = ({ x, y }: { x: number; y: number }) => (
  <path d={`M${x} ${y} l5 -4 l2 5 l5 -4 M${x + 2} ${y + 8} l6 -1 l-1 5 l6 -1`} stroke={C.red} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
);

function Bed({ blanket = "#9bc9ef" }: { blanket?: string }) {
  return (
    <g>
      <rect x="30" y="74" width="12" height="56" rx="4" fill={C.tableDark} />
      <rect x="36" y="100" width="114" height="16" rx="4" fill="#fff" />
      <rect x="40" y="116" width="6" height="14" fill={C.tableDark} />
      <rect x="140" y="116" width="6" height="14" fill={C.tableDark} />
      <ellipse cx="62" cy="98" rx="16" ry="8" fill="#fff" stroke={C.plateRim} />
      <rect x="74" y="92" width="78" height="34" rx="8" fill={blanket} />
      <path d="M80 118 h66" stroke="#fff" strokeWidth="2" opacity=".6" />
    </g>
  );
}

// Criança deitada: só a cabeça aparece sobre o travesseiro.
const LyingChild = ({ face = "closed" }: { face?: Face }) => (
  <g>
    <circle cx="64" cy="88" r="14" fill={C.skin} />
    <path d="M50 86 Q52 70 64 72 Q78 70 78 86 Q72 78 64 79 Q56 78 50 86 Z" fill={C.hair} />
    <FaceArt face={face} cx={64} cy={88} s={0.78} />
  </g>
);

const Mirror = ({ x }: { x: number }) => (
  <rect x={x - 26} y="10" width="52" height="40" rx="8" fill="#dff1fb" stroke="#fff" strokeWidth="3" />
);

const Sink = ({ x }: { x: number }) => (
  <g>
    <path d={`M${x - 28} 98 H${x + 28} Q${x + 26} 112 ${x} 112 Q${x - 26} 112 ${x - 28} 98 Z`} fill="#fff" stroke={C.plateRim} strokeWidth="1.5" />
    <rect x={x - 6} y="112" width="12" height="18" fill="#fff" stroke={C.plateRim} />
    <path d={`M${x + 12} 98 V88 H${x + 4}`} stroke="#9aa3ad" strokeWidth="3" fill="none" />
  </g>
);

const Toilet = ({ x }: { x: number }) => (
  <g>
    <rect x={x - 4} y="64" width="30" height="34" rx="4" fill="#fff" stroke={C.plateRim} strokeWidth="1.5" />
    <ellipse cx={x} cy="100" rx="20" ry="6" fill="#fff" stroke={C.plateRim} strokeWidth="1.5" />
    <path d={`M${x - 16} 102 Q${x - 14} 124 ${x} 126 Q${x + 14} 124 ${x + 16} 102 Z`} fill="#fff" stroke={C.plateRim} strokeWidth="1.5" />
  </g>
);

const Teddy = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <circle cx="-7" cy="-16" r="4" fill="#a86b3c" /><circle cx="7" cy="-16" r="4" fill="#a86b3c" />
    <circle cx="0" cy="-10" r="9" fill="#c98a52" />
    <ellipse cx="0" cy="6" rx="10" ry="11" fill="#c98a52" />
    <circle cx="-3" cy="-11" r="1.2" fill="#2a1d15" /><circle cx="3" cy="-11" r="1.2" fill="#2a1d15" />
    <ellipse cx="0" cy="-7" rx="3" ry="2" fill="#e9c49a" />
  </g>
);

// Blocos de montar: em pé formam uma torre; caídos ficam espalhados no chão.
const BLOCK_COLORS = [C.red, C.blue, C.green, C.shirt];
const Blocks = ({ x, fallen = false }: { x: number; fallen?: boolean }) => (
  <g>
    {BLOCK_COLORS.map((fill, i) => fallen
      ? <rect key={fill} x={x - 22 + i * 14} y={116 + (i % 2) * 2} width="13" height="12" rx="2" fill={fill} transform={`rotate(${[-18, 24, -8, 35][i]} ${x - 16 + i * 14} ${122 + (i % 2) * 2})`} />
      : <rect key={fill} x={x - 7 + (i % 2) * 2} y={116 - i * 12} width="14" height="12" rx="2" fill={fill} />)}
  </g>
);

const Ball = ({ x, y, r = 9 }: { x: number; y: number; r?: number }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill="#fff" stroke="#333" strokeWidth="1.5" />
    <path d={`M${x} ${y - 3} l3 2 l-1 3.5 h-4 l-1 -3.5 Z`} fill="#333" />
  </g>
);

const Book = ({ x, y }: { x: number; y: number }) => (
  <g>
    <path d={`M${x} ${y} Q${x - 10} ${y - 4} ${x - 22} ${y - 2} V${y + 18} Q${x - 10} ${y + 16} ${x} ${y + 20} Z`} fill="#fff" stroke={C.red} strokeWidth="2" />
    <path d={`M${x} ${y} Q${x + 10} ${y - 4} ${x + 22} ${y - 2} V${y + 18} Q${x + 10} ${y + 16} ${x} ${y + 20} Z`} fill="#fff" stroke={C.red} strokeWidth="2" />
    <path d={`M${x - 18} ${y + 4} h12 M${x - 18} ${y + 9} h12 M${x + 6} ${y + 4} h12 M${x + 6} ${y + 9} h10`} stroke="#9aa3ad" strokeWidth="1.5" />
  </g>
);

const Backpack = ({ x, y }: { x: number; y: number }) => (
  <g>
    <path d={`M${x - 8} ${y - 18} Q${x} ${y - 28} ${x + 8} ${y - 18}`} stroke="#c4471f" strokeWidth="3" fill="none" />
    <rect x={x - 16} y={y - 20} width="32" height="40" rx="10" fill={C.food} />
    <rect x={x - 11} y={y} width="22" height="14" rx="4" fill="#c4471f" />
    <line x1={x - 6} y1={y + 4} x2={x + 6} y2={y + 4} stroke="#ffd66b" strokeWidth="2" />
  </g>
);

// ---------- Cenas ----------
const kitchenChild = (arms: Arms, face: Face, x = 100) => <Child x={x} arms={arms} face={face} />;

const scenes: Record<string, { alt: string; art: ReactNode }> = {
  // Acordar
  "bom-dia": {
    alt: "De manhã, a criança acorda e se espreguiça sentada na cama; o sol entra pela janela e a mãe, ao lado da cama, dá bom dia.",
    art: (
      <Bedroom>
        <rect x="74" y="10" width="50" height="40" rx="4" fill="#cfe7fb" stroke="#fff" strokeWidth="3" />
        <line x1="99" y1="10" x2="99" y2="50" stroke="#fff" strokeWidth="3" />
        <circle cx="112" cy="24" r="7" fill="#ffd66b" />
        <path d="M80 44 q6 -6 12 0 q6 -6 12 0" fill="none" stroke="#fff" strokeWidth="2" />
        <Adult who="mae" x={166} arms="wave" />
        <Bed blanket="#f5be3a" />
        <Child x={78} y={20} arms="up" face="happy" legs={false} />
        <rect x="50" y="104" width="102" height="22" rx="8" fill="#9bc9ef" />
        <path d="M58 116 h88" stroke="#fff" strokeWidth="2" opacity=".6" />
      </Bedroom>
    ),
  },
  "lavar-rosto": {
    alt: "No banheiro, a criança lava o rosto com as duas mãos na pia; gotas de água caem.",
    art: (
      <Bathroom>
        <Mirror x={100} />
        <Child x={100} arms="wash" face="closed" legs={false} y={-8}>
          <circle cx="86" cy="55" r="6" fill={C.skin} stroke="#a8714c" strokeWidth="1" />
          <circle cx="114" cy="55" r="6" fill={C.skin} stroke="#a8714c" strokeWidth="1" />
        </Child>
        {[[80, 60], [122, 58], [76, 72], [126, 70]].map(([dx, dy]) => <path key={dx + dy} d={`M${dx} ${dy} q-3 5 0 7 q3 -2 0 -7 Z`} fill={C.water} />)}
        <Sink x={100} />
        <path d="M112 88 v8" stroke={C.water} strokeWidth="3" strokeLinecap="round" />
      </Bathroom>
    ),
  },
  "escovar-dentes": {
    alt: "No banheiro, a criança escova os dentes diante da pia e do espelho.",
    art: (
      <Bathroom>
        <Mirror x={100} />
        <Child x={100} arms="eat" face="open" legs={false} y={-8}>
          <rect x="104" y="56" width="20" height="3" rx="1.5" fill="#4fa3e0" transform="rotate(-20 104 58)" />
          <circle cx="94" cy="60" r="2" fill="#fff" /><circle cx="98" cy="63" r="1.5" fill="#fff" />
        </Child>
        <Sink x={100} />
      </Bathroom>
    ),
  },
  xixi: {
    alt: "No banheiro, a criança aponta para o vaso sanitário.",
    art: <Bathroom><Toilet x={150} /><Child x={80} arms="point" face="open" /></Bathroom>,
  },
  frio: {
    alt: "Neva lá fora e dentro está gelado: a criança de cachecol abraça o corpo, treme e solta fumacinha de frio pela boca.",
    art: (
      <Bedroom view="snow">
        {[[20, 20], [40, 60], [24, 96], [130, 70], [150, 100], [176, 76], [60, 30], [118, 24]].map(([fx, fy]) => (
          <path key={fx * fy} d={`M${fx - 5} ${fy} h10 M${fx} ${fy - 5} v10 M${fx - 3.5} ${fy - 3.5} l7 7 M${fx + 3.5} ${fy - 3.5} l-7 7`}
            stroke="#7cc3f0" strokeWidth="1.6" strokeLinecap="round" />
        ))}
        <Child x={90} arms="cross" face="cold" shirt="#9bc9ef" />
        <rect x="74" y="64" width="32" height="9" rx="4" fill={C.red} />
        <rect x="96" y="68" width="8" height="20" rx="3" fill={C.red} />
        <path d="M108 58 q8 -4 12 2 q8 -2 8 6 q-6 6 -14 2 q-6 2 -6 -10 Z" fill="#fff" stroke="#cfe3ef" />
        <path d="M60 62 q-5 4 0 8 q5 4 0 8 M120 82 q5 4 0 8 q-5 4 0 8" stroke="#4fa3e0" strokeWidth="2" fill="none" strokeLinecap="round" />
      </Bedroom>
    ),
  },
  leite: {
    alt: "Na cozinha, a criança segura um copo de leite; a caixa de leite está na mesa.",
    art: (
      <Kitchen>
        {kitchenChild("hold", "smile")}
        <Glass x={128} y={74} fill="#fff" />
        <Table>
          <rect x="44" y="70" width="20" height="28" fill="#fff" stroke="#4fa3e0" strokeWidth="1.5" />
          <path d="M44 70 L54 60 L64 70 Z" fill="#4fa3e0" />
          <rect x="48" y="80" width="12" height="8" fill="#4fa3e0" />
        </Table>
      </Kitchen>
    ),
  },
  abraco: {
    alt: "A mãe se ajoelha e abraça a criança bem apertado; as duas sorriem de olhos fechados, com corações em volta.",
    art: (
      <Bedroom>
        <Adult who="mae" x={122} y={30} arms="hug" face="closed" />
        <rect x="100" y="134" width="46" height="16" fill={C.floor} />
        <Child x={84} arms="hug" face="closed" />
        <path d="M102 78 Q124 98 140 82" stroke={C.skin} strokeWidth="8" strokeLinecap="round" fill="none" />
        <path d="M108 80 Q90 102 68 86" stroke={people.mae.skin} strokeWidth="8" strokeLinecap="round" fill="none" />
        <Heart x={52} y={30} s={1.3} /><Heart x={150} y={28} s={1} /><Heart x={104} y={14} s={0.8} color={C.pink} />
      </Bedroom>
    ),
  },

  sapato: {
    alt: "No quarto, antes de sair, a criança de meia mostra o tênis que vai calçar; o outro pé de tênis está no chão.",
    art: (
      <Bedroom>
        <Child x={96} arms="hold" face="happy">
          <path d="M114 62 h18 q6 0 6 6 v4 h-26 Z" fill={C.red} />
          <path d="M112 72 h26" stroke="#fff" strokeWidth="2.5" />
          <path d="M118 62 l4 4 M124 62 l4 4" stroke="#fff" strokeWidth="1.5" />
        </Child>
        <ellipse cx="105" cy="129" rx="7.5" ry="4" fill="#fff" stroke={C.plateRim} strokeWidth="1.5" />
        <g transform="translate(140 118)">
          <path d="M0 0 h16 q8 0 8 7 v4 h-24 Z" fill={C.red} />
          <path d="M-1 11 h26" stroke="#fff" strokeWidth="2.5" />
        </g>
      </Bedroom>
    ),
  },

  // Hora de comer
  fome: {
    alt: "Criança com a mão na barriga, pensando em comida, diante de um prato vazio.",
    art: (
      <Kitchen>
        {kitchenChild("belly", "sad", 90)}
        <Bubble x={150} y={30}>
          <ellipse cx="144" cy="32" rx="7" ry="4" fill={C.food} /><ellipse cx="156" cy="32" rx="6" ry="3.5" fill={C.green} />
          <ellipse cx="150" cy="35" rx="14" ry="3.5" fill="none" stroke={C.plateRim} strokeWidth="1.5" />
        </Bubble>
        <Table><Plate x={90} food={false} /></Table>
      </Kitchen>
    ),
  },
  agua: {
    alt: "Criança segurando um copo de água à mesa.",
    art: (
      <Kitchen>
        {kitchenChild("hold", "smile")}
        <Glass x={128} y={74} />
        <Table>
          <path d="M44 98 L44 80 Q44 72 52 72 L58 72 Q64 72 64 80 L64 98 Z" fill="#eef7ff" stroke="#9cc6e6" strokeWidth="1.5" />
          <rect x="45" y="82" width="18" height="15" fill={C.water} />
          <path d="M64 78 Q72 80 66 90" stroke="#9cc6e6" strokeWidth="2.5" fill="none" />
        </Table>
      </Kitchen>
    ),
  },
  mais: {
    alt: "O pai serve mais comida no prato da criança, que sorri pedindo mais.",
    art: (
      <Kitchen>
        <Adult who="pai" x={152} arms="serve" />
        <line x1="110" y1="72" x2="88" y2="88" stroke="#9aa3ad" strokeWidth="2.5" strokeLinecap="round" />
        <ellipse cx="86" cy="89" rx="6" ry="3.5" fill="#9aa3ad" />
        <ellipse cx="86" cy="88" rx="4.5" ry="2.2" fill={C.food} />
        {kitchenChild("down", "happy", 72)}
        <Table><Plate x={78} /></Table>
        <g transform="translate(104 30)"><circle r="10" fill={C.shirt} /><path d="M-5 0 H5 M0 -5 V5" stroke="#fff" strokeWidth="3" strokeLinecap="round" /></g>
      </Kitchen>
    ),
  },
  "por-favor": {
    alt: "A criança junta as mãos pedindo uma fruta que o pai segura.",
    art: (
      <Kitchen>
        <Adult who="pai" x={152} arms="serve" />
        <g><circle cx="108" cy="68" r="7" fill={C.red} /><path d="M108 61 q2 -4 5 -4" stroke={C.green} strokeWidth="2" fill="none" /></g>
        {kitchenChild("pray", "smile", 72)}
        <Table />
      </Kitchen>
    ),
  },
  obrigado: {
    alt: "O pai entrega o prato e a criança agradece feliz, com um coração.",
    art: (
      <Kitchen>
        <Adult who="pai" x={152} arms="serve" />
        {kitchenChild("down", "happy", 72)}
        <Table><Plate x={100} /></Table>
        <Heart x={72} y={18} s={1.3} color={C.shirt} />
      </Kitchen>
    ),
  },
  acabar: {
    alt: "Criança feliz com os braços para cima ao lado do prato vazio.",
    art: <Kitchen>{kitchenChild("up", "happy")}<Table><Plate x={100} empty /><Spoon x={124} y={88} /></Table></Kitchen>,
  },

  // Como me sinto
  dor: {
    alt: "A criança chora com as duas mãos na barriga, que está vermelha de dor; a mãe olha preocupada.",
    art: (
      <Bedroom>
        <Adult who="mae" x={152} face="sad" />
        <circle cx="76" cy="90" r="20" fill={C.red} opacity=".25" />
        <g transform="rotate(-6 76 128)"><Child x={76} arms="belly" face="cry" /></g>
        <Pain x={100} y={80} /><Pain x={44} y={82} /><Pain x={92} y={100} />
        <Bubble x={128} y={18}><text x="128" y="24" textAnchor="middle" fontSize="18" fontWeight="800" fill={C.red} fontFamily="sans-serif">?</text></Bubble>
      </Bedroom>
    ),
  },
  machucar: {
    alt: "No quintal, a criança mostra o joelho machucado com um curativo; a bola ficou no chão.",
    art: (
      <Outdoors>
        <Child x={96} arms="knee" face="cry" />
        <rect x="83" y="112" width="16" height="6" rx="2" fill="#f2c79b" transform="rotate(-10 91 115)" />
        <Ball x={150} y={126} />
      </Outdoors>
    ),
  },
  medo: {
    alt: "À noite, um monstro de sombra com olhos e dentes aparece na porta do armário; a criança treme de medo.",
    art: (
      <Bedroom view="moon">
        <rect x="10" y="30" width="56" height="90" rx="3" fill="#3a4a85" stroke="#8f9bc7" strokeWidth="2" />
        <rect x="36" y="30" width="30" height="90" fill="#0b1230" />
        <path d="M30 120 V64 q0 -20 18 -20 q18 0 18 20 V120 l-6 -8 l-6 8 l-6 -8 l-6 8 l-6 -8 Z" fill="#5a3d8f" />
        <ellipse cx="41" cy="64" rx="5" ry="6" fill="#ffe14d" /><ellipse cx="56" cy="64" rx="5" ry="6" fill="#ffe14d" />
        <circle cx="42" cy="65" r="2" fill="#0b1230" /><circle cx="57" cy="65" r="2" fill="#0b1230" />
        <path d="M38 80 h22 l-3 5 l-3 -5 l-3 5 l-3 -5 l-3 5 l-3 -5 l-3 5 Z" fill="#fff" />
        <Child x={128} arms="up" face="scared" />
        <path d="M100 56 q-5 4 0 8 q5 4 0 8 M156 56 q5 4 0 8 q-5 4 0 8" stroke="#ffe9a3" strokeWidth="2" fill="none" strokeLinecap="round" />
      </Bedroom>
    ),
  },
  triste: {
    alt: "A criança está triste e chora, com uma nuvem de chuva sobre a cabeça.",
    art: (
      <Living>
        <Child x={100} arms="down" face="cry" />
        <path d="M78 18 q4 -10 14 -6 q6 -8 14 0 q10 -2 10 8 q4 6 -4 8 h-30 q-10 -2 -4 -10 Z" fill="#9aa3ad" />
        <path d="M86 30 l-2 6 M98 30 l-2 6 M110 30 l-2 6" stroke="#4fa3e0" strokeWidth="2" strokeLinecap="round" />
      </Living>
    ),
  },
  raiva: {
    alt: "A criança está com raiva: braços cruzados, sobrancelhas franzidas, dentes trincados e fumaça saindo da cabeça; a torre de blocos caiu no chão.",
    art: (
      <Living>
        <circle cx="90" cy="74" r="50" fill={C.red} opacity=".14" />
        <Blocks x={156} fallen />
        <Child x={90} arms="cross" face="angry" />
        <path d="M66 32 q-6 -5 0 -10 q6 -5 0 -10 M114 32 q6 -5 0 -10 q-6 -5 0 -10" stroke="#8a8f99" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M70 132 l-10 2 M72 126 l-9 -4 M110 132 l10 2 M108 126 l9 -4" stroke={C.red} strokeWidth="2.2" strokeLinecap="round" />
      </Living>
    ),
  },
  ajudar: {
    alt: "A criança estica o braço para pegar o ursinho na prateleira alta, que ela não alcança.",
    art: (
      <Living>
        <rect x="120" y="34" width="60" height="5" fill={C.tableDark} />
        <Teddy x={160} y={22} />
        <Child x={110} arms="reach" face="open" />
      </Living>
    ),
  },

  // Hora de dormir
  banho: {
    alt: "A criança toma banho de banheira com espuma e um patinho.",
    art: (
      <Bathroom>
        <Child x={100} y={22} arms="up" face="happy" legs={false} />
        <path d="M30 96 H170 V108 Q170 126 150 126 H50 Q30 126 30 108 Z" fill="#fff" stroke={C.plateRim} strokeWidth="2" />
        {[50, 64, 80, 120, 136, 150].map((bx, i) => <circle key={bx} cx={bx} cy={94 - (i % 2) * 4} r={7 + (i % 3)} fill="#fff" stroke="#dfeaf3" />)}
        <g><ellipse cx="146" cy="88" rx="9" ry="6" fill="#ffd66b" /><circle cx="152" cy="80" r="5" fill="#ffd66b" /><path d="M156 80 l5 1 l-5 2 Z" fill={C.food} /></g>
      </Bathroom>
    ),
  },
  sono: {
    alt: "À noite, a criança de pijama boceja e esfrega o olho, com o ursinho na mão.",
    art: (
      <Bedroom view="moon">
        <Child x={96} arms="head" face="sleepy" shirt="#a9b4f2" />
        <Teddy x={74} y={96} s={0.8} />
        <Zzz x={122} y={30} />
      </Bedroom>
    ),
  },
  dormir: {
    alt: "A criança dorme na cama, coberta, com a lua na janela.",
    art: <Bedroom view="moon"><Bed /><LyingChild /><Zzz x={84} y={66} /><Teddy x={168} y={110} s={0.8} /></Bedroom>,
  },
  beijo: {
    alt: "O pai dá um beijo na testa da criança deitada na cama.",
    art: (
      <Bedroom view="moon">
        <Adult who="pai" x={92} y={44} face="closed" />
        <Bed />
        <LyingChild face="closed" />
        <rect x="76" y="126" width="32" height="24" fill={C.nightFloor} />
        <Heart x={80} y={60} s={0.9} />
      </Bedroom>
    ),
  },
  "eu-amo-voce": {
    alt: "A mãe e a criança, de pijama, com um coração grande entre elas.",
    art: (
      <Bedroom view="moon">
        <Adult who="mae" x={146} />
        <Child x={62} arms="up" face="happy" shirt="#a9b4f2" />
        <Heart x={104} y={64} s={2} />
      </Bedroom>
    ),
  },
  "boa-noite": {
    alt: "Na cama, a criança acena para a mãe, que apaga a luz na porta do quarto.",
    art: (
      <Bedroom view="moon">
        <rect x="156" y="56" width="40" height="64" rx="3" fill="#ffe9a3" />
        <Adult who="mae" x={176} arms="wave" />
        <Bed />
        <LyingChild face="smile" />
        <path d="M78 94 Q90 80 88 68" stroke={C.skin} strokeWidth="7" strokeLinecap="round" fill="none" />
      </Bedroom>
    ),
  },

  // Família
  mae: {
    alt: "Na sala, a criança aponta para a mãe.",
    art: <Living><Adult who="mae" x={136} /><Child x={56} arms="point" face="happy" /></Living>,
  },
  pai: {
    alt: "Na sala, a criança aponta para o pai.",
    art: <Living><Adult who="pai" x={136} /><Child x={56} arms="point" face="happy" /></Living>,
  },
  avo: {
    alt: "Na sala, a criança aponta para a vovó, de cabelo branco e óculos.",
    art: <Living><Adult who="avo" x={136} /><Child x={56} arms="point" face="happy" /></Living>,
  },
  bebe: {
    alt: "O bebê recém-nascido dorme no berço, enrolado numa manta; a mãe olha de trás do berço e a criança aponta para ele.",
    art: (
      <Living>
        <Adult who="mae" x={150} face="happy" />
        {/* berço baixo: colchão, o bebê enrolado na manta e a grade da frente */}
        <rect x="106" y="96" width="84" height="8" rx="3" fill="#fff" stroke={C.plateRim} />
        <ellipse cx="158" cy="92" rx="24" ry="10" fill="#9bc9ef" stroke="#6aa6d8" strokeWidth="1.5" />
        <path d="M146 86 q12 7 26 0" stroke="#fff" strokeWidth="1.5" fill="none" />
        <circle cx="128" cy="88" r="10" fill="#e7b48e" />
        <path d="M120 83 q4 -7 11 -4" stroke={C.hair} strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M122 89 q2.5 -2.5 5 0 M130 89 q2.5 -2.5 5 0" stroke={C.hair} strokeWidth="1.5" fill="none" strokeLinecap="round" />
        <circle cx="128.5" cy="95" r="2.4" fill="#f5be3a" stroke="#c99620" strokeWidth=".8" />
        <rect x="104" y="100" width="88" height="5" rx="2" fill="#b9784a" />
        {[112, 124, 136, 148, 160, 172, 184].map(bx => <rect key={bx} x={bx} y="105" width="3" height="9" fill="#d9b48c" />)}
        <rect x="104" y="114" width="88" height="12" rx="2" fill="#9bc9ef" />
        <rect x="102" y="84" width="6" height="46" rx="3" fill="#b9784a" />
        <rect x="188" y="84" width="6" height="46" rx="3" fill="#b9784a" />
        <Zzz x={176} y={70} color="#6aa6d8" />
        <Child x={56} arms="point" face="happy" />
      </Living>
    ),
  },
  brincar: {
    alt: "Na sala, a criança brinca com blocos, bola e ursinho no tapete.",
    art: (
      <Living>
        <Child x={84} arms="up" face="happy" />
        <rect x="128" y="112" width="14" height="14" fill={C.red} /><rect x="142" y="112" width="14" height="14" fill={C.blue} />
        <rect x="135" y="98" width="14" height="14" fill={C.shirt} />
        <Teddy x={172} y={116} s={0.8} />
        <Ball x={40} y={126} r={7} />
      </Living>
    ),
  },

  // Escola
  escola: {
    alt: "A criança de mochila chega à escola, um prédio com bandeira e relógio.",
    art: (
      <Outdoors>
        <rect x="90" y="46" width="100" height="72" fill="#ffe9a3" stroke={C.tableDark} strokeWidth="2" />
        <path d="M84 48 L140 22 L196 48 Z" fill={C.blue} />
        <circle cx="140" cy="38" r="6" fill="#fff" stroke={C.tableDark} />
        <path d="M140 38 v-4 M140 38 h3" stroke={C.tableDark} strokeWidth="1.2" />
        <rect x="128" y="86" width="24" height="32" fill={C.tableDark} />
        {[100, 162].map(wx => <rect key={wx} x={wx} y="60" width="18" height="16" fill="#cfe7fb" stroke="#fff" strokeWidth="2" />)}
        <line x1="190" y1="22" x2="190" y2="46" stroke="#6b6b6b" strokeWidth="2" />
        <path d="M190 22 h-14 l4 5 l-4 5 h14 Z" fill={C.green} />
        <Backpack x={48} y={86} />
        <Child x={48} arms="wave" face="happy" />
      </Outdoors>
    ),
  },
  amigo: {
    alt: "Duas crianças amigas acenam lado a lado no pátio.",
    art: (
      <Outdoors>
        <Child x={70} arms="wave" face="happy" />
        <Child x={134} arms="wave" face="happy" shirt={C.green} skin="#8a5a3c" hair="#1e1510" puffs />
        <Heart x={102} y={30} />
      </Outdoors>
    ),
  },
  mochila: {
    alt: "Na sala de aula, a criança levanta a mochila.",
    art: <Classroom><Child x={92} arms="hold" face="happy" /><Backpack x={130} y={62} /></Classroom>,
  },
  livro: {
    alt: "Na sala de aula, a criança segura um livro aberto.",
    art: <Classroom><Child x={110} arms="pray" face="smile" /><Book x={110} y={70} /></Classroom>,
  },
  lapis: {
    alt: "Na carteira, a criança desenha um sol no papel com um lápis.",
    art: (
      <Classroom>
        <Child x={100} arms="down" face="smile" />
        <rect x="40" y="100" width="120" height="8" rx="2" fill={C.table} />
        <rect x="52" y="108" width="6" height="26" fill={C.tableDark} /><rect x="142" y="108" width="6" height="26" fill={C.tableDark} />
        <rect x="70" y="90" width="40" height="10" fill="#fff" transform="skewX(-20)" />
        <circle cx="74" cy="95" r="3" fill="#ffd66b" />
        <g transform="rotate(-35 124 90)"><rect x="110" y="86" width="30" height="6" fill="#ffd66b" /><path d="M110 86 l-7 3 l7 3 Z" fill="#e9c49a" /><rect x="140" y="86" width="4" height="6" fill={C.pink} /></g>
      </Classroom>
    ),
  },
  bola: {
    alt: "No quintal, a criança comemora ao lado da bola de futebol.",
    art: (
      <Outdoors>
        <Child x={84} arms="up" face="happy" />
        <Ball x={136} y={122} r={10} />
        <path d="M150 112 h10 M152 120 h12 M150 128 h10" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      </Outdoors>
    ),
  },
};


// Mini-histórias: nos sinais menos óbvios, três quadros contam a situação
// (1 → 2 → 3) dentro da mesma moldura 4:3 das outras cenas.
const Apple = ({ x, y }: { x: number; y: number }) => (
  <g><circle cx={x} cy={y} r="7" fill={C.red} /><path d={`M${x} ${y - 7} q2 -4 5 -4`} stroke={C.green} strokeWidth="2" fill="none" /></g>
);
const PlusBubble = () => (
  <Bubble x={150} y={30}><g transform="translate(150 30)"><circle r="9" fill={C.shirt} /><path d="M-5 0H5M0-5V5" stroke="#fff" strokeWidth="3" strokeLinecap="round" /></g></Bubble>
);

const Gift = ({ x, y, open = false }: { x: number; y: number; open?: boolean }) => (
  <g>
    {open && <Teddy x={x} y={y - 16} s={0.7} />}
    <rect x={x - 11} y={y - 8} width="22" height="18" rx="2" fill={C.red} />
    {!open && <><rect x={x - 13} y={y - 13} width="26" height="7" rx="2" fill={C.red} /><rect x={x - 2} y={y - 13} width="4" height="23" fill="#ffd66b" />
      <path d={`M${x} ${y - 13} q-8 -9 -10 -2 q4 4 10 2 q8 -9 10 -2 q-4 4 -10 2`} fill="#ffd66b" /></>}
    {open && <rect x={x - 2} y={y - 8} width="4" height="18" fill="#ffd66b" />}
  </g>
);
const IceCream = ({ x, y, falling = false }: { x: number; y: number; falling?: boolean }) => (
  <g transform={falling ? `rotate(150 ${x} ${y})` : undefined}>
    <path d={`M${x - 6} ${y} L${x + 6} ${y} L${x} ${y + 16} Z`} fill="#e3b06b" />
    <circle cx={x} cy={y - 4} r="7" fill="#f6a3c0" /><circle cx={x - 2} cy={y - 7} r="1.3" fill={C.red} />
  </g>
);
const Splat = ({ x, y }: { x: number; y: number }) => (
  <g>
    <path d={`M${x - 16} ${y} q4 -8 10 -4 q4 -8 10 -2 q8 -4 8 4 q4 4 -4 4 h-22 q-6 0 -2 -2 Z`} fill="#f6a3c0" />
    <path d={`M${x + 4} ${y - 2} L${x + 18} ${y - 6} L${x + 16} ${y + 2} Z`} fill="#e3b06b" />
  </g>
);
const FruitBowl = ({ x }: { x: number }) => (
  <g>
    <circle cx={x - 7} cy="88" r="6" fill={C.red} /><circle cx={x + 5} cy="88" r="6" fill="#68b36b" /><circle cx={x - 1} cy="82" r="6" fill="#f5be3a" />
    <path d={`M${x - 16} 90 h32 q-2 10 -16 10 q-14 0 -16 -10 Z`} fill="#9bc9ef" />
  </g>
);

const stories: Record<string, { alt: string; panels: () => ReactNode[] }> = {
  mais: {
    alt: "Mini-história: o prato da criança fica vazio; ela pede mais; o pai serve mais comida.",
    panels: () => [
      <Kitchen>{kitchenChild("down", "sad")}<Table><Plate x={100} empty /><Spoon x={124} y={88} /></Table></Kitchen>,
      <Kitchen>{kitchenChild("hold", "open", 90)}<PlusBubble /><Table><Plate x={90} empty /></Table></Kitchen>,
      scenes.mais.art,
    ],
  },
  acabar: {
    alt: "Mini-história: a criança come; o prato fica vazio; ela levanta os braços porque acabou.",
    panels: () => [
      <Kitchen>{kitchenChild("eat", "open")}<Table><Plate x={100} /></Table></Kitchen>,
      <Kitchen>{kitchenChild("belly", "happy")}<Table><Plate x={100} empty /></Table></Kitchen>,
      scenes.acabar.art,
    ],
  },
  obrigado: {
    alt: "Mini-história: a vovó chega com um presente; a criança recebe o presente; ela agradece, feliz, com um coração.",
    panels: () => [
      <Living><Adult who="avo" x={140} arms="serve" /><Gift x={98} y={70} /><Child x={52} arms="down" face="open" /></Living>,
      <Living><Adult who="avo" x={140} face="happy" /><Child x={66} arms="hold" face="happy" /><Gift x={92} y={64} /></Living>,
      <Living><Adult who="avo" x={140} face="happy" /><Child x={66} arms="pray" face="happy" /><Gift x={104} y={122} open />
        <Bubble x={98} y={22}><Heart x={98} y={24} s={1.2} /></Bubble></Living>,
    ],
  },
  "por-favor": {
    alt: "Mini-história: a criança junta as mãos e pede uma maçã por favor; o pai entrega a maçã; ela come feliz.",
    panels: () => [
      <Kitchen><Adult who="pai" x={152} />{kitchenChild("pray", "smile", 72)}
        <Bubble x={112} y={22}><Apple x={106} y={24} /><text x="120" y="29" fontSize="14" fontWeight="800" fill={C.blue} fontFamily="sans-serif">?</text></Bubble>
        <Table><FruitBowl x={150} /></Table></Kitchen>,
      <Kitchen><Adult who="pai" x={152} arms="serve" face="happy" /><Apple x={108} y={68} />{kitchenChild("hold", "happy", 72)}<Table /></Kitchen>,
      <Kitchen><Adult who="pai" x={152} face="happy" />{kitchenChild("eat", "happy", 72)}<Apple x={82} y={60} /><Heart x={120} y={30} /><Table /></Kitchen>,
    ],
  },
  machucar: {
    alt: "Mini-história: a criança corre atrás da bola; tropeça e cai; mostra o joelho machucado, chorando.",
    panels: () => [
      <Outdoors><Child x={80} arms="up" face="happy" /><Ball x={140} y={124} /><path d="M50 90 h-14 M52 104 h-18" stroke="#fff" strokeWidth="3" strokeLinecap="round" /></Outdoors>,
      <Outdoors><g transform="rotate(-75 100 128)"><Child x={100} arms="up" face="scared" /></g><Ball x={170} y={124} />
        <path d="M60 84 l-6 -8 M70 80 l0 -10 M80 84 l6 -8" stroke={C.red} strokeWidth="2.5" strokeLinecap="round" /></Outdoors>,
      scenes.machucar.art,
    ],
  },
  triste: {
    alt: "Mini-história: a criança está feliz com um sorvete; o sorvete cai no chão; ela chora triste.",
    panels: () => [
      <Outdoors><Child x={96} arms="hold" face="happy" /><IceCream x={124} y={62} /></Outdoors>,
      <Outdoors><Child x={96} arms="hold" face="scared" /><IceCream x={132} y={96} falling /><path d="M120 70 v8 M132 66 v8" stroke="#9aa3ad" strokeWidth="2" strokeLinecap="round" /></Outdoors>,
      <Outdoors><Child x={96} arms="down" face="cry" /><Splat x={138} y={124} />
        <path d="M70 18 q4 -10 14 -6 q6 -8 14 0 q10 -2 10 8 q4 6 -4 8 h-30 q-10 -2 -4 -10 Z" fill="#9aa3ad" />
        <path d="M78 30 l-2 6 M90 30 l-2 6 M102 30 l-2 6" stroke="#4fa3e0" strokeWidth="2" strokeLinecap="round" /></Outdoors>,
    ],
  },
  raiva: {
    alt: "Mini-história: a criança monta uma torre de blocos; a bola derruba a torre; ela fica com raiva, de braços cruzados.",
    panels: () => [
      <Living><Child x={78} arms="hold" face="happy" /><Blocks x={128} /></Living>,
      <Living><Child x={74} arms="down" face="open" />
        <g transform="rotate(-24 126 128)"><Blocks x={126} /></g><Ball x={150} y={106} />
        <path d="M160 96 l7 -4 M162 106 h9 M160 116 l7 4" stroke="#9aa3ad" strokeWidth="2" strokeLinecap="round" /></Living>,
      scenes.raiva.art,
    ],
  },
  ajudar: {
    alt: "Mini-história: a criança não alcança o ursinho na prateleira; chama a mãe; a mãe ajuda e ela abraça o ursinho.",
    panels: () => [
      scenes.ajudar.art,
      <Living><rect x="120" y="34" width="60" height="5" fill={C.tableDark} /><Teddy x={160} y={22} /><Adult who="mae" x={40} arms="wave" /><Child x={112} arms="wave" face="open" /></Living>,
      <Living><Adult who="mae" x={150} face="happy" /><Child x={84} arms="hold" face="happy" /><Teddy x={110} y={70} s={0.9} /><Heart x={118} y={26} /></Living>,
    ],
  },
  xixi: {
    alt: "Mini-história: a criança sente vontade de fazer xixi; avisa apontando o banheiro; fica aliviada.",
    panels: () => [
      <Living><Child x={100} arms="belly" face="scared" /><path d="M70 96 q-6 4 0 8 M130 96 q6 4 0 8" stroke={C.blue} strokeWidth="2" fill="none" strokeLinecap="round" /></Living>,
      scenes.xixi.art,
      <Bathroom><Toilet x={150} /><Child x={80} arms="up" face="happy" /></Bathroom>,
    ],
  },
};

const PANELS = [[2, 2], [101, 2], [51.5, 76]] as const;

function StoryArt({ panels }: { panels: ReactNode[] }) {
  return (
    <>
      <rect width="200" height="150" fill="#fff" />
      {panels.map((panel, i) => {
        const [x, y] = PANELS[i];
        return (
          <g key={i}>
            <svg x={x} y={y} width="97" height="72" viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice">{panel}</svg>
            <rect x={x} y={y} width="97" height="72" rx="4" fill="none" stroke="#12295a" strokeWidth="1.5" />
            <circle cx={x + 8} cy={y + 8} r="6" fill={C.shirt} stroke="#12295a" strokeWidth="1" />
            <text x={x + 8} y={y + 11} textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#12295a" fontFamily="sans-serif">{i + 1}</text>
          </g>
        );
      })}
      <path d="M176 80 Q180 104 156 112" stroke="#12295a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M160 106 L154 112.5 L162 116" stroke="#12295a" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

export function hasScene(signId: string) {
  return signId in scenes;
}

// cover: a cena preenche a caixa, recortada no centro (miniaturas redondas).
// single: só a cena principal, sem a mini-história (miniaturas pequenas).
export function Scene({ signId, className = "", cover = false, single = false }: { signId: string; className?: string; cover?: boolean; single?: boolean }) {
  const scene = scenes[signId];
  if (!scene) return null;
  const story = cover || single ? undefined : stories[signId];
  return (
    <svg viewBox="0 0 200 150" role="img" aria-label={story ? story.alt : scene.alt} preserveAspectRatio={cover ? "xMidYMid slice" : undefined}
      className={`block ${cover ? "w-full h-full" : "w-full h-auto"} ${className}`}>
      {story ? <StoryArt panels={story.panels()} /> : scene.art}
    </svg>
  );
}
