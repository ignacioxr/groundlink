# Groundlink

[![CI](https://github.com/ignacioxr/groundlink/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ignacioxr/groundlink/actions/workflows/ci.yml)

Command-and-control (C2) console for monitoring and commanding autonomous ground vehicles in real time. The vehicles are simulated.

## Architecture

![Groundlink architecture: simulated vehicles, MQTT broker, web console and TAK bridge](docs/architecture.excalidraw.png)

- **broker/**: Mosquitto config (raw MQTT on 1883, MQTT over WebSockets on 9001)
- **simulator/**: simulated vehicle fleet; one MQTT client per vehicle, publishing telemetry and connection status and executing commands
- **web/**: React + TypeScript + Vite operator console: live map (MapLibre, MIL-STD-2525 symbols), link status, and HALT / RESUME commands
- **tak-bridge/**: translates vehicle telemetry and status into Cursor on Target (CoT) and streams it to TAK clients over TCP

## MQTT topics

| Topic | Payload | QoS | Retained | Rate |
|---|---|---|---|---|
| `vehicles/{id}/telemetry` | `{ vehicleId, ts, lat, lon, hae, heading, speedMps, battery, gpsDenied, mode }` | 0 | No | ~5 Hz |
| `vehicles/{id}/status` | `{ vehicleId, state: "ONLINE" \| "OFFLINE", reason }` | 1 | Yes | On change |
| `vehicles/{id}/commands` | `{ commandId, type: "HALT" \| "RESUME", issuedAt }` | 1 | No | On demand |
| `vehicles/{id}/commands/ack` | `{ commandId, vehicleId, status: "ACCEPTED" \| "REJECTED", reason? }` | 1 | No | One per command |

Units on the wire are SI (meters, m/s). Conversion happens only at the display layer.

**Why the split:**

- **Telemetry is perishable.** A lost position is replaced 200 ms later, so QoS 0 is enough. It is not retained, because an old position shown as current is worse than no position.
- **Status is state.** It uses QoS 1 so it arrives, and it is retained so a console that opens or refreshes immediately learns which vehicles are online or offline, without waiting for traffic.
- **Commands and acks must arrive**, so they use QoS 1. They are never retained: a retained HALT would be replayed to the vehicle every time it reconnects.

## Detecting a lost vehicle

The console combines two independent signals:

1. **Broker-confirmed (Last Will and Testament).** Each vehicle connects with a will of `OFFLINE / connection-lost` (retained, QoS 1). If the connection dies without a clean disconnect, the broker publishes it for the vehicle. A silent connection is declared dead after 1.5 x the keepalive (5 s keepalive, so 7.5 s) plus the broker's own check interval: 7.6 to 9.3 s in local tests.
2. **Telemetry age (UI side).** The console tracks when it last received telemetry for each vehicle (browser receive time, not the vehicle timestamp, to avoid clock skew). A ticking clock re-renders the list so silence becomes visible even when no messages arrive.

Link status shown per vehicle:

| Status | Rule |
|---|---|
| `OFFLINE` | The broker reported OFFLINE (wins over everything else) |
| `OK` | Last telemetry less than 1.5 s ago |
| `STALE` | 1.5 s to 5 s, or online but no telemetry yet |
| `LOST` | 5 s or more with no telemetry |

The telemetry timeout catches a vehicle whose connection is still open but whose publisher is stuck. The will catches a dead connection, confirmed by the broker.

On a graceful shutdown, the simulator publishes `OFFLINE / shutdown` itself before disconnecting. A clean disconnect makes the broker discard the will, so the reason tells the operator whether the vehicle was stopped on purpose or dropped.

## Commands

The console sends `HALT` / `RESUME` with a unique `commandId`. The vehicle applies the command and answers on the ack topic. The console tracks each command:

| State | Meaning |
|---|---|
| `PENDING` | Sent, no ack yet |
| `ACCEPTED` | The vehicle applied it |
| `REJECTED` | The vehicle refused it (for example `invalid-command`, `battery-depleted`, `command-expired`), or the console was offline and never sent it (`console-offline`) |
| `TIMEOUT` | No ack within 5 s. This means unknown, not failed: a late ack still resolves it |

**Idempotency, in two layers:**

- **Transport duplicates.** QoS 1 is at-least-once, so the same command can arrive twice. The vehicle remembers recent `commandId`s and answers a duplicate with the same ack, without applying it again.
- **Operator duplicates.** Commands set a target state instead of toggling, so HALT on a halted vehicle is still a halted vehicle.

**Safety rules in the console:**

- Commands are disabled for `LOST` and `OFFLINE` vehicles.
- `HALT` is never blocked by a pending command; `RESUME` is.
- Nothing is sent while the console's own broker connection is down, so commands clicked while offline are not queued and delivered later.

**Command expiry.** A command sent just before a link freezes or drops can still reach the vehicle late, because QoS 1 retries it. A late `HALT` is safe, a late `RESUME` is not, so only `RESUME` expires:

- **On the vehicle.** A `RESUME` whose `issuedAt` is more than 5 s from the vehicle's clock, in the past or in the future, is answered with `REJECTED (command-expired)`. This is the main protection, because the message may already have left the broker when the vehicle froze.
- **On the broker.** The console publishes `RESUME` with an MQTT 5 message expiry of 5 s, so the broker drops it if it is still waiting to be delivered.

The age check needs the console and vehicle clocks to be synchronized (NTP or GPS time in a real deployment).

## TAK integration (Cursor on Target)

TAK clients (ATAK on Android, WinTAK, iTAK) exchange **Cursor on Target (CoT)**, an XML event format that says "this thing is at this place, as of this time". The `tak-bridge` service subscribes to the same MQTT topics as the console and streams CoT to any TAK client that connects to it.

**Why a separate bridge:** TAK clients speak raw TCP, which a browser cannot serve, and keeping the TAK protocol at the edge means the rest of the system only speaks MQTT. Adding another consumer (TAK, a logger, an analytics service) does not change the vehicles or the console.

**How telemetry maps to CoT:**

| CoT field | Value | Meaning |
|---|---|---|
| `uid` | `groundlink.{vehicleId}` | Stable id, so each update moves the same marker |
| `type` | `a-f-G-E-V` | Friendly ground vehicle (equipment). Same taxonomy as the MIL-STD-2525 SIDC `SFGPEV` the console draws, so both show the same symbol |
| `how` | `m-g`, or `h-e` when GPS is denied | Machine GPS, or human estimated |
| `time` / `start` | Bridge send time | Not the vehicle timestamp, to avoid clock skew (same rule as the console) |
| `stale` | `time` + 10 s | When TAK should stop trusting the position. This is TAK's equivalent of the console's STALE/LOST logic |
| `point` | `lat`, `lon`, `hae`, `ce`, `le` | Position, height above the WGS84 ellipsoid, horizontal and vertical error in meters (`9999999` = unknown when GPS is denied) |
| `detail/contact` | `callsign` | The label shown on the map |
| `detail/track` | `course`, `speed` | Heading in degrees, speed in m/s |

**Stream behavior:**

- **Throttled to 1 Hz per vehicle.** TAK often runs over constrained tactical radio links, and 5 Hz telemetry adds nothing to a map. The newest position wins.
- **Snapshot on connect.** A client that connects receives the last known state of every vehicle the bridge has seen since it started, instead of an empty map until the next update.
- **OFFLINE means stale now.** When a vehicle's status turns OFFLINE, the bridge re-sends its last position with `stale` equal to `time`, so TAK clients mark it stale immediately instead of waiting 10 s.
- **Slow clients do not hold the bridge back.** If a client has more than 64 KB waiting to be sent, new updates for that client are dropped. Positions are perishable, so the next update replaces a dropped one.
- **Framing.** Events are written one after another, separated by a newline, with no XML declaration. TAK clients split the stream on `</event>`, and an `<?xml ...?>` declaration preceded by a newline is invalid XML, which made clients drop every event after the first.

## Run locally

Requires Node 22.12+ and Docker.

```bash
docker compose up -d

cd simulator && cp .env.example .env && npm i && npm start

# in another terminal
cd web && cp .env.example .env && npm i && npm run dev

# in another terminal (optional, for TAK clients)
cd tak-bridge && cp .env.example .env && npm i && npm start
```

Watch status and command traffic as the broker sees it:

```bash
docker compose exec broker mosquitto_sub -t 'vehicles/+/status' -t 'vehicles/+/commands/#' -v -q 1
```

Send a command by hand:

```bash
docker compose exec broker mosquitto_pub -q 1 -t vehicles/ugv-01/commands -m '{"commandId":"t1","type":"HALT","issuedAt":0}'
```

Read the CoT stream as a TAK client would (one line per event):

```bash
nc localhost 8087
```

## Connect ATAK

Tested with ATAK-CIV (Civil Use) from Google Play.

1. Put the phone on the same Wi-Fi network as the machine running the bridge, and find that machine's IP (`ipconfig getifaddr en0` on macOS).
2. Check the bridge is reachable through that IP: `nc <ip> 8087` should print events. On macOS, allow `node` to accept incoming connections if asked.
3. In ATAK: menu > Settings > Network Preferences > TAK Servers > Add.
4. Name: `Groundlink`, Address: the IP from step 1. Check Advanced Options, set Streaming Protocol to TCP and Server Port to `8087`. No SSL, username or password.
5. The bridge logs `[cot] client connected`. The vehicles appear in Seattle (the simulator's default origin).

## Tests

Unit tests run with Vitest and need no broker, browser or Docker. From the repo root:

```bash
(cd web && npm test)
(cd simulator && npm test)
(cd tak-bridge && npm test)
```

| Package | What is covered |
|---|---|
| `web` | Link status limits (`OK` / `STALE` / `LOST` / `OFFLINE`), when a command can be sent, acks, late acks and timeouts |
| `simulator` | Movement, halting, stopping when the battery is depleted, rejected `RESUME`, command expiry |
| `tak-bridge` | Telemetry to CoT mapping, XML escaping, stream framing (no XML declaration), 1 Hz throttle |

GitHub Actions runs the tests and the type-check for the three packages, plus the web lint and build, on every pull request and on every push to `main`.

## Failure-mode checks

The simulator and the bridge run with the same command line, so find the simulator's process id by excluding the one listening on 8087. Run this again after each simulator restart:

```bash
SIM_PID=$(pgrep -f "^node .*src/index.ts" | grep -vx "$(lsof -ti tcp:8087 -sTCP:LISTEN)")
```

| Action | Expected in the console |
|---|---|
| Ctrl+C the simulator | `OFFLINE (shutdown)` immediately |
| Refresh the browser with the simulator stopped | `OFFLINE` rows restored from retained status |
| `kill -9 $SIM_PID` | `OFFLINE (connection-lost)` almost instantly (the OS closes the socket, the broker publishes the will) |
| `kill -STOP $SIM_PID` | `STALE` at ~1.5 s, `LOST` at ~5 s, `OFFLINE (connection-lost)` at ~8 to 9 s (keepalive timeout, like a dead radio link) |
| `kill -CONT $SIM_PID` after OFFLINE | Reconnects, publishes `ONLINE`, back to `OK` |
| Send the same `commandId` twice | One state change, two identical acks |
| Click HALT, `kill -STOP $SIM_PID`, click RESUME right away, wait 6 s, `kill -CONT $SIM_PID` | `RESUME TIMEOUT`, then `RESUME REJECTED (command-expired)`; the vehicle stays `IDLE` |
| `kill -STOP $SIM_PID`, click HALT right away, wait 5 s | `HALT TIMEOUT`; after a quick `kill -CONT $SIM_PID`, a late `HALT ACCEPTED` |

With a TAK client connected:

| Action | Expected in ATAK |
|---|---|
| Ctrl+C the simulator | Vehicles marked stale immediately (OFFLINE status mapped to `stale` = now) |
| `kill -STOP $SIM_PID` | Vehicles marked stale at ~8 to 9 s, when the keepalive OFFLINE arrives |
| `kill -STOP` both the simulator and the bridge | Vehicles marked stale ~10 s after the last update on their own (CoT `stale`), with no message from the bridge |
| Ctrl+C the bridge, then `npm start` | ATAK reconnects and the active vehicles reappear |
| Close the client abruptly | The bridge logs the client error and keeps serving other clients |

Clear a retained status left by a vehicle that no longer exists:

```bash
docker compose exec broker mosquitto_pub -t "vehicles/<id>/status" -r -n
```

An empty retained payload deletes the retained message; the console ignores empty payloads.

## Current limitations

- **GPS-denied is only partly implemented.** The telemetry field and the CoT mapping exist, but the simulator always reports `gpsDenied: false` and the console does not display it yet.
- **Altitude is not simulated.** `hae` is always 0.
- **No integration tests yet.** The unit tests cover the pure logic; the failure-mode checks above are manual.
- **The console does not show its own broker connection.** If it drops, every vehicle becomes `LOST`.

## Security note

The broker allows anonymous connections over plain TCP/WebSocket, and the TAK bridge serves plain, unauthenticated TCP on 8087. Both are for local development only. A real deployment needs:

- **Broker:** TLS and per-client authentication and ACLs (for example, only the console may publish to `commands`, and only vehicle `X` may publish to `vehicles/X/...`).
- **TAK:** TLS on port 8089 with client certificates, so only enrolled devices receive vehicle positions.
