import { useEffect, useRef } from "react";
import {
  LatencyTracker,
  classifyConnectionQuality,
  createClientId,
  decodePacket,
  encodePacket,
  makePingId,
  resolveBrowserWsUrl
} from "@iphone-shooter/networking";
import { PROTOCOL_VERSION, now } from "@iphone-shooter/shared";
import type { ClientPacket, ServerPacket } from "@iphone-shooter/types";
import { useGameStore } from "../stores/gameStore";

const clientId = createClientId("game");

export function useGameSocket() {
  const reconnectAttempt = useRef(0);

  useEffect(() => {
    let disposed = false;
    let ws: WebSocket | null = null;
    let pingTimer = 0;
    let snapshotTimer = 0;
    let reconnectTimer = 0;
    let lastMessageAt = now();
    const latency = new LatencyTracker();

    const connect = () => {
      useGameStore.getState().setPhase(reconnectAttempt.current === 0 ? "connecting" : "reconnecting");
      ws = new WebSocket(resolveBrowserWsUrl(import.meta.env.VITE_SERVER_WS_URL));

      ws.addEventListener("open", () => {
        reconnectAttempt.current = 0;
        useGameStore.getState().setSocketError(null);
        useGameStore.getState().setPhase("pairing");

        const controllerOrigin = import.meta.env.VITE_CONTROLLER_ORIGIN;
        const packet: ClientPacket = {
          v: PROTOCOL_VERSION,
          t: "game:create",
          clientId,
          ...(controllerOrigin ? { controllerOrigin } : {})
        };
        ws?.send(encodePacket(packet));

        pingTimer = window.setInterval(() => {
          ws?.send(
            encodePacket({
              v: PROTOCOL_VERSION,
              t: "ping",
              id: makePingId(),
              clientTime: now()
            })
          );
        }, 1000);

        snapshotTimer = window.setInterval(() => {
          const sessionId = useGameStore.getState().session?.sessionId;
          if (!sessionId || ws?.readyState !== WebSocket.OPEN) {
            return;
          }
          ws.send(
            encodePacket({
              v: PROTOCOL_VERSION,
              t: "game:state",
              sessionId,
              snapshot: useGameStore.getState().snapshot()
            })
          );
        }, 250);
      });

      ws.addEventListener("message", (event) => {
        lastMessageAt = now();
        const packet = decodePacket(event.data) as ServerPacket | null;
        if (!packet) {
          return;
        }
        handleServerPacket(packet, latency);
      });

      ws.addEventListener("close", () => {
        cleanupIntervals();
        if (disposed) {
          return;
        }
        useGameStore.getState().setControllerStatus(false, "offline", null);
        useGameStore.getState().setPhase("reconnecting");
        scheduleReconnect();
      });

      ws.addEventListener("error", () => {
        useGameStore.getState().setSocketError("Could not reach the session server.");
      });
    };

    const scheduleReconnect = () => {
      reconnectAttempt.current += 1;
      const delay = Math.min(5000, 400 + reconnectAttempt.current * 500);
      reconnectTimer = window.setTimeout(connect, delay);
    };

    const cleanupIntervals = () => {
      window.clearInterval(pingTimer);
      window.clearInterval(snapshotTimer);
    };

    connect();

    const qualityTimer = window.setInterval(() => {
      const quality = classifyConnectionQuality(useGameStore.getState().linkPingMs, now() - lastMessageAt);
      if (quality === "offline") {
        useGameStore.getState().setControllerStatus(false, "offline", useGameStore.getState().controllerBattery);
      }
    }, 1000);

    return () => {
      disposed = true;
      cleanupIntervals();
      window.clearInterval(qualityTimer);
      window.clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, []);
}

function handleServerPacket(packet: ServerPacket, latency: LatencyTracker) {
  const store = useGameStore.getState();

  switch (packet.t) {
    case "game:session":
      store.setSession(packet.session);
      store.setPhase("pairing");
      break;
    case "controller:input":
      store.setControllerInput(packet.frame);
      store.setControllerStatus(true, "excellent", packet.frame.batteryLevel);
      store.setPhase("connected");
      break;
    case "peer:status":
      if (packet.status.role === "controller") {
        store.setControllerStatus(packet.status.connected, packet.status.quality, packet.status.batteryLevel ?? null);
        if (packet.status.connected) {
          store.setPhase("connected");
        }
      }
      break;
    case "pong": {
      latency.add(now() - packet.clientTime);
      store.setLinkPing(latency.average);
      break;
    }
    case "error":
      store.setSocketError(packet.message);
      store.setPhase("error");
      break;
    case "heartbeat":
    case "controller:ready":
    case "game:state":
      break;
    default:
      break;
  }
}
