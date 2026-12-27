import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { Sidebar } from "./components/Sidebar";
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
const PAGES = {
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
    const [tab, setTab] = useState("dashboard");
    const [paletteOpen, setPaletteOpen] = useState(false);
    const Page = PAGES[tab];
    useEffect(() => {
        function onKey(e) {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                setPaletteOpen(true);
            }
        }
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);
    return (_jsxs("div", { style: { display: "flex", height: "100%" }, children: [_jsx(Sidebar, { active: tab, onSelect: setTab }), _jsxs("div", { style: { flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }, children: [_jsx(TopBar, { tab: tab, onOpenPalette: () => setPaletteOpen(true), onNavigate: setTab }), _jsxs("div", { style: { flex: 1, display: "flex", minWidth: 0, minHeight: 0 }, children: [_jsx("main", { style: { flex: 1, minWidth: 0, overflow: "auto" }, children: tab === "projects" ? _jsx(ProjectsPage, { onNavigate: setTab }) : Page && _jsx(Page, {}) }), _jsx(AgentActivityPanel, { defaultExpanded: tab === "chats" })] })] }), _jsx(CommandPalette, { open: paletteOpen, onClose: () => setPaletteOpen(false), onNavigate: setTab })] }));
}
