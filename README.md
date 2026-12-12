# Groundlink

Command-and-control (C2) console for monitoring autonomous ground vehicles in real time.

## Architecture

```
simulator (Node) --MQTT/TCP :1883--> Mosquitto broker --MQTT/WebSocket :9001--> web (React)
```

- **broker/**: Mosquitto config (raw MQTT on 1883, MQTT over WebSockets on 9001)
- **simulator/**: simulated vehicle fleet; one MQTT client per vehicle, publishing telemetry and connection status and executing commands
- **web/**: React + TypeScript + Vite operator console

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

1. **Broker-confirmed (Last Will and Testament).** Each vehicle connects with a will of `OFFLINE / connection-lost` (retained, QoS 1). If the connection dies without a clean disconnect, the broker publishes it for the vehicle. A missing connection is detected after 1.5 x the keepalive (5 s keepalive, so 7.5 s).
2. **Telemetry age (UI side).** The console tracks when it last received telemetry for each vehicle (browser receive time, not the vehicle timestamp, to avoid clock skew). A ticking clock re-renders the list so silence becomes visible even when no messages arrive.

Link status shown per vehicle:

| Status | Rule |
|---|---|
| `OFFLINE` | The broker reported OFFLINE (wins over everything else) |
| `OK` | Last telemetry less than 1.5 s ago |
| `STALE` | 1.5 s to 5 s, or online but no telemetry yet |
| `LOST` | More than 5 s with no telemetry |

The telemetry timeout catches a vehicle whose connection is still open but whose publisher is stuck. The will catches a dead connection, confirmed by the broker.

On a graceful shutdown, the simulator publishes `OFFLINE / shutdown` itself before disconnecting. A clean disconnect makes the broker discard the will, so the reason tells the operator whether the vehicle was stopped on purpose or dropped.

## Commands

The console sends `HALT` / `RESUME` with a unique `commandId`. The vehicle applies the command and answers on the ack topic. The console tracks each command:

| State | Meaning |
|---|---|
| `PENDING` | Sent, no ack yet |
| `ACCEPTED` | The vehicle applied it |
| `REJECTED` | The vehicle refused it (for example `invalid-command`, `battery-depleted`), or the console was offline and never sent it (`console-offline`) |
| `TIMEOUT` | No ack within 5 s. This means unknown, not failed: a late ack still resolves it |

**Idempotency, in two layers:**

- **Transport duplicates.** QoS 1 is at-least-once, so the same command can arrive twice. The vehicle remembers recent `commandId`s and answers a duplicate with the same ack, without applying it again.
- **Operator duplicates.** Commands set a target state instead of toggling, so HALT on a halted vehicle is still a halted vehicle.

**Safety rules in the console:**

- Commands are disabled for `LOST` and `OFFLINE` vehicles.
- `HALT` is never blocked by a pending command; `RESUME` is.
- Nothing is sent while the console's own broker connection is down, so a command cannot be queued and delivered much later.

**Known limitation:** a command already handed to the broker can still reach a vehicle late (for example after a link freeze). The next step is MQTT 5 message expiry on commands, so the broker drops them once they are too old to be safe.

## Run locally

Requires Node 22+ and Docker.

```bash
docker compose up -d

cd simulator && cp .env.example .env && npm i && npm start

# in another terminal
cd web && cp .env.example .env && npm i && npm run dev
```

Watch status and command traffic as the broker sees it:

```bash
docker compose exec broker mosquitto_sub -t 'vehicles/+/status' -t 'vehicles/+/commands/#' -v -q 1
```

Send a command by hand:

```bash
docker compose exec broker mosquitto_pub -q 1 -t vehicles/ugv-01/commands -m '{"commandId":"t1","type":"HALT","issuedAt":0}'
```

## Failure-mode checks

| Action | Expected in the console |
|---|---|
| Ctrl+C the simulator | `OFFLINE (shutdown)` immediately |
| Refresh the browser with the simulator stopped | `OFFLINE` rows restored from retained status |
| `kill -9 $(pgrep -f "^node .*src/index.ts")` | `OFFLINE (connection-lost)` almost instantly (the OS closes the socket, the broker publishes the will) |
| `kill -STOP $(pgrep -f "^node .*src/index.ts")` | `STALE` at ~1.5 s, `LOST` at ~5 s, `OFFLINE (connection-lost)` at ~7.5 s (keepalive timeout, like a dead radio link) |
| `kill -CONT` the same process | Reconnects, publishes `ONLINE`, back to `OK` |
| Send the same `commandId` twice | One state change, two identical acks |
| `kill -STOP`, click HALT, wait 5 s | `HALT TIMEOUT`; after a quick `kill -CONT`, a late `HALT ACCEPTED` |

Clear a retained status left by a vehicle that no longer exists:

```bash
docker compose exec broker mosquitto_pub -t "vehicles/<id>/status" -r -n
```

An empty retained payload deletes the retained message; the console ignores empty payloads.

## Security note

The broker allows anonymous connections over plain TCP/WebSocket. This is for local development only; a real deployment needs TLS and per-client authentication and ACLs (for example, only the console may publish to `commands`, and only vehicle `X` may publish to `vehicles/X/...`).
