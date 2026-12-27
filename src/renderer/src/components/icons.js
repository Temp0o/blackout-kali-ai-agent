import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
function base(props, children) {
    const { size = 16, ...rest } = props;
    return (_jsx("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", ...rest, children: children }));
}
/**
 * The Blackout mark: "Striking Wyrm" — a coiled serpent-dragon caught mid
 * strike, head thrust forward with jaws open and interlocking fangs, swept
 * horns, a saw-tooth dorsal spine, and a tail that coils into a spade-shaped
 * barb (also reading as a cursor/exploit arrow). A deliberate nod to Kali
 * Linux's dragon — the forward lean, the coil, all sharp angles, no rounded
 * edges — without copying its artwork. Designed by an Opus design pass and
 * rasterized with the identical polygons in scripts/generate-icon.mjs so
 * the sidebar mark and the generated app icon match exactly.
 */
export const IconLogo = ({ size = 18, ...rest }) => (_jsxs("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", "aria-hidden": "true", ...rest, children: [_jsx("polygon", { points: "23.8,7.2 21.8,5.2 19.6,4.9 18.6,2.8 16.8,4.3 9,0.5 14.8,5.2 7.6,4 13,6.7 8.8,7.6 11.4,9.1 6.8,10.6 9.6,11.9 5.2,13.6 7.8,14.9 3.2,17.6 6,18.3 5.2,21.2 8.5,23.3 15,23.2 17.6,22.3 18.6,23.9 23.9,20.4 18.4,17 18.1,19.6 13.5,19.4 11,18.5 10.5,16.5 12,14.5 15,13.6 18,14.8 22.5,14.2 21.8,11.6 21,13 19.9,11.8 19.3,13 15.8,9.8 17.8,8.6 18.5,10.6 19.3,8.3 20.8,10.2 21.4,7.9", fill: "#f4f4f5" }), _jsx("polygon", { points: "17.6,5.9 20.6,7.1 18.4,7.3", fill: "#ef4444" })] }));
export const IconDashboard = (p) => base(p, _jsxs(_Fragment, { children: [_jsx("rect", { x: "3", y: "3", width: "7", height: "9", rx: "1.5" }), _jsx("rect", { x: "14", y: "3", width: "7", height: "5", rx: "1.5" }), _jsx("rect", { x: "14", y: "12", width: "7", height: "9", rx: "1.5" }), _jsx("rect", { x: "3", y: "16", width: "7", height: "5", rx: "1.5" })] }));
export const IconChat = (p) => base(p, _jsx("path", { d: "M4 4h16v12H8l-4 4V4z" }));
export const IconFolder = (p) => base(p, _jsx("path", { d: "M3 6a1 1 0 0 1 1-1h4.2l2 2H20a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6z" }));
export const IconTool = (p) => base(p, _jsx("path", { d: "M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2-2z" }));
export const IconTarget = (p) => base(p, _jsxs(_Fragment, { children: [_jsx("circle", { cx: "12", cy: "12", r: "8" }), _jsx("circle", { cx: "12", cy: "12", r: "4" }), _jsx("circle", { cx: "12", cy: "12", r: "0.6", fill: "currentColor" })] }));
export const IconTerminal = (p) => base(p, _jsxs(_Fragment, { children: [_jsx("rect", { x: "3", y: "4", width: "18", height: "16", rx: "1.5" }), _jsx("path", { d: "M7 9l3 3-3 3M13 15h4" })] }));
export const IconSkill = (p) => base(p, _jsx("path", { d: "M12 3l1.8 4.6L18 9l-4.2 1.4L12 15l-1.8-4.6L6 9l4.2-1.4L12 3zM19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2z" }));
export const IconSettings = (p) => base(p, _jsxs(_Fragment, { children: [_jsx("circle", { cx: "12", cy: "12", r: "3" }), _jsx("path", { d: "M19.4 13.5a7.6 7.6 0 0 0 0-3l1.9-1.3-2-3.4-2.2.7a7.6 7.6 0 0 0-2.6-1.5L14 2.5h-4l-.5 2.5a7.6 7.6 0 0 0-2.6 1.5l-2.2-.7-2 3.4 1.9 1.3a7.6 7.6 0 0 0 0 3L2.7 15l2 3.4 2.2-.7a7.6 7.6 0 0 0 2.6 1.5l.5 2.3h4l.5-2.3a7.6 7.6 0 0 0 2.6-1.5l2.2.7 2-3.4-1.9-1.5z" })] }));
export const IconSearch = (p) => base(p, _jsxs(_Fragment, { children: [_jsx("circle", { cx: "11", cy: "11", r: "7" }), _jsx("path", { d: "M21 21l-4.3-4.3" })] }));
export const IconChevronRight = (p) => base(p, _jsx("path", { d: "M9 6l6 6-6 6" }));
export const IconChevronLeft = (p) => base(p, _jsx("path", { d: "M15 6l-6 6 6 6" }));
export const IconChevronDown = (p) => base(p, _jsx("path", { d: "M6 9l6 6 6-6" }));
export const IconCheck = (p) => base(p, _jsx("path", { d: "M5 12l5 5L20 7" }));
export const IconX = (p) => base(p, _jsx("path", { d: "M6 6l12 12M18 6L6 18" }));
export const IconAlert = (p) => base(p, _jsxs(_Fragment, { children: [_jsx("path", { d: "M12 3l10 18H2L12 3z" }), _jsx("path", { d: "M12 10v4M12 17.5v.1" })] }));
export const IconInfo = (p) => base(p, _jsxs(_Fragment, { children: [_jsx("circle", { cx: "12", cy: "12", r: "9" }), _jsx("path", { d: "M12 11v5.5M12 7.5v.1" })] }));
export const IconPlay = (p) => base(p, _jsx("path", { d: "M7 4l13 8-13 8V4z" }));
export const IconPlus = (p) => base(p, _jsx("path", { d: "M12 5v14M5 12h14" }));
export const IconRefresh = (p) => base(p, _jsxs(_Fragment, { children: [_jsx("path", { d: "M3 11a9 9 0 0 1 15.3-5.3L21 8" }), _jsx("path", { d: "M21 3v5h-5" }), _jsx("path", { d: "M21 13a9 9 0 0 1-15.3 5.3L3 16" }), _jsx("path", { d: "M3 21v-5h5" })] }));
export const IconDownload = (p) => base(p, _jsxs(_Fragment, { children: [_jsx("path", { d: "M12 3v12m0 0l-4-4m4 4l4-4" }), _jsx("path", { d: "M4 19h16" })] }));
export const IconLink = (p) => base(p, _jsxs(_Fragment, { children: [_jsx("path", { d: "M9 15l6-6" }), _jsx("path", { d: "M14 5l1.5-1.5a3.5 3.5 0 0 1 5 5L19 10" }), _jsx("path", { d: "M10 19l-1.5 1.5a3.5 3.5 0 0 1-5-5L5 14" })] }));
export const IconShield = (p) => base(p, _jsx("path", { d: "M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z" }));
export const IconServer = (p) => base(p, _jsxs(_Fragment, { children: [_jsx("rect", { x: "3", y: "4", width: "18", height: "6", rx: "1.2" }), _jsx("rect", { x: "3", y: "14", width: "18", height: "6", rx: "1.2" }), _jsx("path", { d: "M7 7h.01M7 17h.01" })] }));
export const IconActivity = (p) => base(p, _jsx("path", { d: "M3 12h4l2 7 4-14 2 7h6" }));
export const IconCpu = (p) => base(p, _jsxs(_Fragment, { children: [_jsx("rect", { x: "6", y: "6", width: "12", height: "12", rx: "1.5" }), _jsx("path", { d: "M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" })] }));
export const IconHistory = (p) => base(p, _jsxs(_Fragment, { children: [_jsx("path", { d: "M3 12a9 9 0 1 0 3-6.7V8" }), _jsx("path", { d: "M3 3v4.3h4.3" }), _jsx("path", { d: "M12 8v4l3 2" })] }));
