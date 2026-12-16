# Wi-Fi Rogue AP / Evil Twin Setup

> Stand up a cloned, authorized-scope access point to assess client behavior against rogue-AP
> attacks (e.g. does staff connect to an unverified network with a familiar SSID).

## When to use this skill

An authorized engagement explicitly scopes a rogue-AP / evil-twin test against a named SSID, as
part of assessing client-side Wi-Fi hygiene. Never run this against an SSID or organization
outside the written scope — an evil twin captures real client traffic/credentials by design.

## Workflow

1. **Identify the legitimate target SSID and channel** (from an authorized survey pass).
   - `airodump-ng <mon-iface>` to confirm SSID/BSSID/channel currently in use.
2. **Prepare a cloned AP configuration.**
   - Write a `hostapd.conf` with the target `ssid`, matching `channel`, and `interface` set to
     your AP-capable adapter (a second adapter if you're also running `airodump-ng`/deauth).
3. **Bring the clone up.**
   - `hostapd hostapd.conf`
4. **Provide DHCP/DNS so clients can actually associate.**
   - `dnsmasq -C dnsmasq.conf -d` — configure a scoped subnet, gateway, and DNS pointing at your
     capture/portal host.
5. **(Optional) Weaken the legitimate AP's attractiveness during the test window.**
   - `aireplay-ng -0 <count> -a <legit-bssid> <mon-iface>` — targeted deauth of the real AP only,
     within the authorized test window, to encourage reassociation to the clone.
6. **Observe and log.**
   - `tcpdump -i <ap-iface> -w evil-twin-capture.pcap` — record what associates and any plaintext
     traffic, strictly for the authorized assessment.
7. **Tear down cleanly** at the end of the window: stop `hostapd`/`dnsmasq`, restore the adapter
   out of AP mode, and record findings (who connected, what was observed) in the Target's notes.

## Notes

- This is one of the most client-impacting tests in the Wi-Fi skill set — confirm the engagement's
  written scope and time window before every run, not just once at project start.
- This file is user-editable: swap in your preferred captive-portal tooling, adjust the
  `hostapd.conf`/`dnsmasq.conf` templates, or add a credential-capture logging step your reporting
  format expects.
