import { lazy, Suspense, useEffect, useState } from "react";
import { TrailMap } from "@/pages/TrailMap";
import { TrailSession } from "@/pages/TrailSession";
import { FamilyPage } from "@/pages/FamilyPage";
import { AlbumPage } from "@/pages/AlbumPage";
import { RobotPage } from "@/pages/RobotPage";
import { useProgress } from "@/domain/routine/progress";
import { Trail } from "@/domain/routine/trails";
import { HAS_SERVER } from "@/services/api";
import { useSession } from "@/domain/account/session";

// Conta e painel da escola dependem do servidor; ficam fora do Pages.
const AccountPage = HAS_SERVER ? lazy(() => import("@/pages/AccountPage").then(module => ({default: module.AccountPage}))) : null;
// O dicionário dos pais funciona também no Pages; o treino com a câmera e o tutor dependem do servidor.
const ParentsPage = lazy(() => import("@/pages/ParentsPage").then(module => ({default: module.ParentsPage})));
const SchoolPage = HAS_SERVER ? lazy(() => import("@/pages/SchoolPage").then(module => ({default: module.SchoolPage}))) : null;

// Tela de teste dos modelos de sinais em estudo, aberta por #teste-sinais. Ela depende
// do servidor local de testeMP/temporal, então fica fora da versão do Pages.
const LAB_HASHES = ["#teste-sinais", "#testar-processamento"];
const SignLabPage = import.meta.env.VITE_RECOGNIZER === "browser" ? null : lazy(() => import("@/pages/SignLabPage"));

// Protótipo do robô repetindo sinais, aberto por #robo-sinais. Não depende do servidor.
const SignRobotLab = lazy(() => import("@/pages/SignRobotLab"));

// Conversa em Libras com o robô, para o adulto. Abre pela área Para a família ou por #conversa.
const ChatPage = lazy(() => import("@/pages/ChatPage"));
const PhraseChatPage = lazy(() => import("@/pages/PhraseChatPage"));

const MascotLab = import.meta.env.DEV ? lazy(() => import("@/pages/MascotLab")) : null;

function useHash() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const update = () => setHash(window.location.hash);
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  return hash;
}

type View = { name: "map" } | { name: "session"; trail: Trail } | { name: "family" } | { name: "album" } | { name: "robot" } | { name: "account" } | { name: "parents" } | { name: "chat"; topic?: string };

function App() {
  const [view, setView] = useState<View>({name: "map"});
  // Sinal que a missão da família pediu para treinar no espaço do adulto.
  const [parentSign, setParentSign] = useState<string | undefined>();
  const [parentTab, setParentTab] = useState<"dicionario" | "tutor">("dicionario");
  const hash = useHash();
  const session = useSession();
  const toMap = () => { setView({name: "map"}); window.scrollTo({top: 0}); };
  const go = (name: "family" | "album" | "robot" | "account" | "parents") => { setView({name} as View); window.scrollTo({top: 0}); };
  const isSchool = session.me?.user.role === "school";
  // O tema ganho na caixa surpresa vale para todas as telas com .theme-bg.
  const theme = useProgress().rewards.theme;
  useEffect(() => {
    if (theme) document.documentElement.dataset.theme = theme;
    else delete document.documentElement.dataset.theme;
  }, [theme]);

  if (SignLabPage && LAB_HASHES.includes(hash)) return <Suspense fallback={null}><SignLabPage onBack={() => { window.location.hash = ""; }} /></Suspense>;
  if (hash === "#robo-sinais") return <Suspense fallback={null}><SignRobotLab onBack={() => { window.location.hash = ""; }} /></Suspense>;
  if (hash === "#conversa-frases") return <Suspense fallback={null}><PhraseChatPage onBack={() => { window.location.hash = "#robo-sinais"; }} /></Suspense>;
  if (hash === "#conversa") return <Suspense fallback={null}><ChatPage onBack={() => { window.location.hash = ""; }} /></Suspense>;
  if (MascotLab && hash === "#mascote") return <Suspense fallback={null}><MascotLab /></Suspense>;
  if (AccountPage && view.name === "account") return <Suspense fallback={null}><AccountPage onBack={toMap} onOpenSchool={toMap} /></Suspense>;
  // A conta da escola abre direto no painel das famílias.
  if (SchoolPage && isSchool) return <Suspense fallback={null}><SchoolPage onOpenAccount={() => go("account")} /></Suspense>;
  if (view.name === "parents") return <Suspense fallback={null}><ParentsPage key={`${parentTab}:${parentSign ?? ""}`} startSign={parentSign} startTab={parentTab}
    onBack={() => go("family")} onOpenAccount={HAS_SERVER ? () => go("account") : undefined} /></Suspense>;
  if (view.name === "session") return <TrailSession key={view.trail.id} trail={view.trail} onExit={toMap} onOpenAlbum={() => { setView({name: "album"}); window.scrollTo({top: 0}); }} />;
  if (view.name === "family") return <FamilyPage onBack={toMap} onOpenChat={topic => { setView({name: "chat", topic}); window.scrollTo({top: 0}); }} onOpenParents={(signId, tab = "dicionario") => { setParentSign(signId); setParentTab(tab); go("parents"); }} onOpenAccount={HAS_SERVER ? () => go("account") : undefined} />;
  if (view.name === "album") return <AlbumPage onBack={toMap} />;
  if (view.name === "robot") return <RobotPage onBack={toMap} />;
  if (view.name === "chat") return <Suspense fallback={null}><ChatPage startTopic={view.topic} onBack={() => go("family")} /></Suspense>;
  return <TrailMap onSelectTrail={trail => setView({name: "session", trail})} onOpenFamily={() => go("family")} onOpenAlbum={() => go("album")}
    onOpenRobot={() => go("robot")} onOpenAccount={HAS_SERVER ? () => go("account") : undefined} />;
}

export default App;
