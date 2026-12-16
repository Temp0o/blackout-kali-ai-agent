export function ChatsPage() {
  return (
    <div style={{ padding: 24 }}>
      <h2 style={{ margin: "0 0 4px" }}>Chats</h2>
      <p style={{ color: "var(--text-1)", margin: "0 0 20px" }}>
        Chat + agent loop lands in build phase 3 (§11). This is the UI shell.
      </p>
      <div
        style={{
          border: "1px solid var(--border)",
          borderRadius: "var(--radius)",
          background: "var(--bg-1)",
          padding: 16,
          color: "var(--text-2)",
          fontSize: 13,
        }}
      >
        No chats yet.
      </div>
    </div>
  );
}
