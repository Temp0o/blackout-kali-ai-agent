import { useEffect, useState } from "react";
import { Sidebar, type TabId } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { CommandPalette } from "./components/CommandPalette";
import { DashboardPage } from "./pages/DashboardPage";
import { ChatsPage } from "./pages/ChatsPage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { ToolsPage } from "./pages/ToolsPage";
import { TargetsPage } from "./pages/TargetsPage";
import { FindingsPage } from "./pages/FindingsPage";
import { SkillsPage } from "./pages/SkillsPage";
import { TerminalPage } from "./pages/TerminalPage";
import { SettingsPage } from "./pages/SettingsPage";
import { AgentActivityPanel } from "./components/AgentActivityPanel";

const PAGES: Partial<Record<TabId, () => JSX.Element>> = {
  dashboard: DashboardPage,
  chats: ChatsPage,
  tools: ToolsPage,
  targets: TargetsPage,
  findings: FindingsPage,
  skills: SkillsPage,
  terminal: TerminalPage,
  settings: SettingsPage,
};

export default function App() {
  const [tab, setTab] = useState<TabId>("dashboard");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const Page = PAGES[tab];

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div style={{ display: "flex", height: "100%" }}>
      <Sidebar active={tab} onSelect={setTab} />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        <TopBar tab={tab} onOpenPalette={() => setPaletteOpen(true)} onNavigate={setTab} />
        <div style={{ flex: 1, display: "flex", minWidth: 0, minHeight: 0 }}>
          <main style={{ flex: 1, minWidth: 0, overflow: "auto" }}>
            {tab === "projects" ? <ProjectsPage onNavigate={setTab} /> : Page && <Page />}
          </main>
          <AgentActivityPanel defaultExpanded={tab === "chats"} />
        </div>
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onNavigate={setTab} />
    </div>
  );
}
