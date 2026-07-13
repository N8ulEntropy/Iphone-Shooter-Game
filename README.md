# iPhone Shooter

A QR-paired 3D shooter prototype where the Mac runs the game and an iPhone browser becomes the wireless controller.

## Architecture

```text
apps/
  game/         React + Vite + Three.js + React Three Fiber + Rapier
  controller/   Mobile Safari controller web app
  server/       Node.js WebSocket session broker + QR generation

packages/
  networking/   Packet encoding, button masks, latency helpers
  shared/       Constants, math, validation helpers
  types/        Shared strict TypeScript contracts
  ui/           Small shared UI utilities
```

## Local Run

1. Copy `.env.example` to `.env` and set `PUBLIC_HOST` to the Mac LAN IP address.
2. Install dependencies: `pnpm install`
3. Start all apps: `pnpm dev`
4. Open the game at `http://localhost:5173`
5. Scan the QR code with the iPhone.

The controller dev server binds to `0.0.0.0`, so the iPhone can load it from the Mac LAN IP. For production or reliable Safari motion access, serve the controller over HTTPS and use WSS for the WebSocket endpoint.

## Runtime Ports

- Game: `5173`
- Controller: `5174`
- WebSocket/QR server: `8787`

## Controls

The iPhone sends 60 Hz optimized JSON input frames with joystick axes, swipe look deltas, gyro/orientation data, accelerometer samples, button bitmasks, sensitivity, and calibration state. The game also includes a keyboard/mouse fallback for development.
