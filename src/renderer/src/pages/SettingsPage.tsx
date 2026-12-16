import { useEffect, useState } from "react";
import type { SystemInfo } from "../../../shared/ipc";

declare global {
  interface Window {
    blackout: {
      getSystemInfo: () => Promise<SystemInfo>;
    };
  }
}

export function SettingsPage() {
  const [info, setInfo] = useState<SystemInfo | null>(null);

  useEffect(() => {
    window.blackout?.getSystemInfo().then(setInfo).catch(() => setInfo(null));
  }, []);

  return (
    <div style={{ padding: 24, maxWidth: 560 }}>
      <h2 style={{ margin: "0 0 4px" }}>Settings</h2>
      <p style={{ color: "var(--text-1)", marginBottom: 20 }}>
        Model backend, air-gapped mode, and system scan live here (§3/§4). Stub below shows the
        live environment detection wired through IPC.
      </p>
      <div
        style={{
          border: "1px solid var(--border)",
          borderRadius: "var(--radius)",
          background: "var(--bg-1)",
          padding: 16,
          fontSize: 13,
          fontFamily: "var(--mono)",
        }}
      >
        {info ? (
          <pre style={{ margin: 0, whiteSpace: "pre-wrap" }}>{JSON.stringify(info, null, 2)}</pre>
        ) : (
          <span style={{ color: "var(--text-2)" }}>Loading system info…</span>
        )}
      </div>
    </div>
  );
}
