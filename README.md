# Groundlink

Command-and-control (C2) console for monitoring autonomous ground vehicles in real time.

## Architecture

```
simulator (Node) --MQTT/TCP :1883--> Mosquitto broker --MQTT/WebSocket :9001--> web (React)
```

- **broker/**: Mosquitto config (raw MQTT on 1883, MQTT over WebSockets on 9001)
- **simulator/**: simulated vehicle fleet publishing telemetry to `vehicles/{id}/telemetry`
- **web/**: React + TypeScript + Vite operator console

## Run locally

Requires Node 22+ and Docker.

```bash
docker compose up -d

cd simulator && cp .env.example .env && npm i && npm start

# in another terminal
cd web && cp .env.example .env && npm i && npm run dev
```
