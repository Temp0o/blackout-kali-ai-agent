import type { Target } from "../../shared/types.js";

/**
 * A narrow, opt-out pre-flight check -- not the generic command filter the
 * project deliberately avoids (see tools.ts). It fires only for the small,
 * well-known Wi-Fi *attack* command family the system prompt already warns
 * the model to check scope for (deauth, handshake capture/crack, WPS),
 * extracts the BSSID/SSID the command targets, and blocks only a clear
 * mismatch against the saved wireless Targets list. Every other command --
 * recon, diagnostics, anything else the model runs -- is completely
 * unaffected, and an ambiguous command (no extractable BSSID/SSID) fails
 * open rather than becoming a brittle parser that blocks things it merely
 * doesn't recognize the shape of.
 */
const ATTACK_COMMAND_PATTERN = /\b(aireplay-ng|aircrack-ng|hcxdumptool|hcxpcapngtool|reaver|wifite|bully)\b/i;

const BSSID_PATTERN = /\b([0-9A-Fa-f]{2}(?::[0-9A-Fa-f]{2}){5})\b/;
const BSSID_FLAG_PATTERN = /-b\s+([0-9A-Fa-f]{2}(?::[0-9A-Fa-f]{2}){5})/i;
const ESSID_FLAG_PATTERN = /(?:-e|--essid)\s+(?:"([^"]+)"|'([^']+)'|(\S+))/;

export interface WifiScopeCheck {
  blocked: boolean;
  reason?: string;
}

export function checkWifiScope(command: string, targets: Target[]): WifiScopeCheck {
  if (!ATTACK_COMMAND_PATTERN.test(command)) return { blocked: false };

  const bssid = (command.match(BSSID_FLAG_PATTERN)?.[1] ?? command.match(BSSID_PATTERN)?.[1])?.toUpperCase();
  const essidMatch = command.match(ESSID_FLAG_PATTERN);
  const essid = essidMatch?.[1] ?? essidMatch?.[2] ?? essidMatch?.[3];

  // Nothing to check the command against -- fail open rather than guess.
  if (!bssid && !essid) return { blocked: false };

  const wirelessTargets = targets.filter((t) => t.scopeType === "wireless");
  const inScope = wirelessTargets.some((t) => {
    const scope = t.scope.toUpperCase();
    const notes = t.notes.toUpperCase();
    if (bssid && (scope === bssid || notes.includes(bssid))) return true;
    if (essid && scope === essid.toUpperCase()) return true;
    return false;
  });

  if (inScope) return { blocked: false };

  const what = bssid ?? essid;
  return {
    blocked: true,
    reason:
      `Blocked: this command targets "${what}", which doesn't match any saved Target scoped as Wi-Fi. ` +
      `Add it as a Target first (Targets page -> scan for networks -> select it), or double-check the ` +
      `BSSID/SSID you meant to use.`,
  };
}
