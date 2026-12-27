# Wi-Fi Rogue AP / Evil Twin Setup

> Stand up a cloned, authorized-scope access point to assess client behavior against rogue-AP
> attacks (e.g. does staff connect to an unverified network with a familiar SSID).

## When to use this skill

An authorized engagement explicitly scopes a rogue-AP / evil-twin test against a named SSID, as
part of assessing client-side Wi-Fi hygiene. Never run this against an SSID or organization
outside the written scope — an evil twin captures real client traffic/credentials by design.

## Workflow

1. **Identify the legitimate target SSID and channel** (from an authorized survey pass).
   - Confirm the SSID is a Target tagged with scope type "Wireless" before proceeding — an evil
     twin against the wrong network is a real-world incident, not just a failed test.
   - `airodump-ng` is an ncurses tool that opens the terminal directly for its live screen — run
     non-interactively it can hang indefinitely even inside `timeout` (confirmed elsewhere: the
     same command sat with zero output for 50+ seconds without a real terminal attached). Always
     background it and read the file it writes, never run it as a plain foreground call:
     `nohup timeout 20 airodump-ng -w survey <mon-iface> > /dev/null 2>&1 & echo "survey pid $!"`,
     `sleep 22`, `cat survey-01.csv`, `kill <pid> 2>/dev/null` — to confirm the SSID/BSSID/channel
     currently in use.
2. **Prepare a cloned AP configuration.**
   - Write a `hostapd.conf` with the target `ssid`, matching `channel`, and `interface` set to
     your AP-capable adapter (a second adapter if you're also running `airodump-ng`/deauth).
3. **Bring the clone up, in the background.**
   - `hostapd` blocks in the foreground by default, which would never let this tool call return —
     daemonize it explicitly: `hostapd -B hostapd.conf` (the `-B` flag backgrounds it immediately).
   - Verify it actually came up before continuing: `iw dev <ap-iface> info` should now show it in
     AP mode.
4. **Provide DHCP/DNS so clients can actually associate, in the background.**
   - `nohup dnsmasq -C dnsmasq.conf > /dev/null 2>&1 & echo "dnsmasq pid $!"` — configure a scoped
     subnet, gateway, and DNS pointing at your capture/portal host in `dnsmasq.conf` first. Note
     the PID for teardown in step 7.
5. **(Optional) Weaken the legitimate AP's attractiveness during the test window.**
   - `aireplay-ng -0 <count> -a <legit-bssid> <mon-iface>` — targeted deauth of the real AP only,
     within the authorized test window, to encourage reassociation to the clone. This completes on
     its own (foreground, bounded by `<count>` packets) without needing to be backgrounded.
6. **Observe and log, in the background.**
   - `nohup tcpdump -i <ap-iface> -w evil-twin-capture.pcap > /dev/null 2>&1 & echo "tcpdump pid $!"`
     — record what associates and any plaintext traffic, strictly for the authorized assessment.
   - Check in periodically with `tcpdump -r evil-twin-capture.pcap -c 20` (reads what's captured so
     far without disturbing the running capture) rather than waiting for it to "finish" — it won't.
7. **Tear down cleanly** at the end of the window: `kill` the `hostapd`/`dnsmasq`/`tcpdump` PIDs
   from steps 3-6, restore the adapter out of AP mode, and record findings (who connected, what was
   observed) in the Target's notes.

## Notes

- This is one of the most client-impacting tests in the Wi-Fi skill set — confirm the engagement's
  written scope and time window before every run, not just once at project start.
- This file is user-editable: swap in your preferred captive-portal tooling, adjust the
  `hostapd.conf`/`dnsmasq.conf` templates, or add a credential-capture logging step your reporting
  format expects.
