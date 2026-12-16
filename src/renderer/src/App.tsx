import { useState } from "react";
import { Sidebar, type TabId } from "./components/Sidebar";
import { DashboardPage } from "./pages/DashboardPage";
import { ChatsPage } from "./pages/ChatsPage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { ToolsPage } from "./pages/ToolsPage";
import { TargetsPage } from "./pages/TargetsPage";
import { SkillsPage } from "./pages/SkillsPage";
import { TerminalPage } from "./pages/TerminalPage";
import { SettingsPage } from "./pages/SettingsPage";
import { AgentActivityPanel } from "./components/AgentActivityPanel";

const PAGES: Record<TabId, () => JSX.Element> = {
  dashboard: DashboardPage,
  chats: ChatsPage,
  projects: ProjectsPage,
  tools: ToolsPage,
  targets: TargetsPage,
  skills: SkillsPage,
  terminal: TerminalPage,
  settings: SettingsPage,
};

export default function App() {
  const [tab, setTab] = useState<TabId>("dashboard");
  const Page = PAGES[tab];

  return (
    <div style={{ display: "flex", height: "100%" }}>
      <Sidebar active={tab} onSelect={setTab} />
      <div style={{ flex: 1, display: "flex", minWidth: 0 }}>
        <main style={{ flex: 1, minWidth: 0, overflow: "auto" }}>
          <Page />
        </main>
        {tab === "chats" && <AgentActivityPanel />}
      </div>
    </div>
  );
}
