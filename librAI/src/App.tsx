import { useEffect, useState } from "react";
import { TrailMap } from "@/pages/TrailMap";
import { TrailSession } from "@/pages/TrailSession";
import { FamilyPage } from "@/pages/FamilyPage";
import { AlbumPage } from "@/pages/AlbumPage";
import { RobotPage } from "@/pages/RobotPage";
import { useProgress } from "@/domain/routine/progress";
import { Trail } from "@/domain/routine/trails";

type View = { name: "map" } | { name: "session"; trail: Trail } | { name: "family" } | { name: "album" } | { name: "robot" };

function App() {
  const [view, setView] = useState<View>({name: "map"});
  const toMap = () => { setView({name: "map"}); window.scrollTo({top: 0}); };
  // O tema ganho na caixa surpresa vale para todas as telas com .theme-bg.
  const theme = useProgress().rewards.theme;
  useEffect(() => {
    if (theme) document.documentElement.dataset.theme = theme;
    else delete document.documentElement.dataset.theme;
  }, [theme]);

  if (view.name === "session") return <TrailSession key={view.trail.id} trail={view.trail} onExit={toMap} onOpenAlbum={() => { setView({name: "album"}); window.scrollTo({top: 0}); }} />;
  if (view.name === "family") return <FamilyPage onBack={toMap} />;
  if (view.name === "album") return <AlbumPage onBack={toMap} />;
  if (view.name === "robot") return <RobotPage onBack={toMap} />;
  return <TrailMap onSelectTrail={trail => setView({name: "session", trail})} onOpenFamily={() => setView({name: "family"})}
    onOpenAlbum={() => setView({name: "album"})} onOpenRobot={() => { setView({name: "robot"}); window.scrollTo({top: 0}); }} />;
}

export default App;
