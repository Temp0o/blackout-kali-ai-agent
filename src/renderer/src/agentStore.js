let state = { conversations: [], activeId: null, steps: [] };
const listeners = new Set();
function notify() {
    for (const l of listeners)
        l();
}
export function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}
// Returns the current snapshot. useSyncExternalStore compares this by
// reference to decide whether to re-render, so every mutation below
// replaces `state` with a brand new object instead of mutating it in
// place -- mutating in place would keep the same reference and silently
// stop re-renders in any component that has no other reason to re-render.
export function getState() {
    return state;
}
export function setConversations(updater) {
    const conversations = typeof updater === "function" ? updater(state.conversations) : updater;
    state = { ...state, conversations };
    notify();
}
export function setActiveId(id) {
    state = { ...state, activeId: id };
    notify();
}
export function pushStep(event) {
    state = { ...state, steps: [...state.steps.slice(-49), event] };
    notify();
}
export function updateStep(requestId, patch) {
    state = { ...state, steps: state.steps.map((s) => (s.requestId === requestId ? { ...s, ...patch } : s)) };
    notify();
}
export function newConversation() {
    return { id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, title: "New conversation", messages: [] };
}
export function startNewConversation(projectId) {
    const conv = newConversation();
    if (projectId)
        conv.projectId = projectId;
    setConversations((prev) => [conv, ...prev]);
    setActiveId(conv.id);
    return conv.id;
}
export function deleteConversation(id) {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (state.activeId === id)
        setActiveId(null);
}
export function setConversationProject(id, projectId) {
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, projectId } : c)));
}
export function titleFor(messages) {
    const firstUser = messages.find((m) => m.role === "user");
    if (!firstUser)
        return "New conversation";
    const text = firstUser.content.trim().replace(/\s+/g, " ");
    return text.length > 36 ? `${text.slice(0, 36)}…` : text || "New conversation";
}
