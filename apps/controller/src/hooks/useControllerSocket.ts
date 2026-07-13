import { useEffect, useMemo, useRef, useState } from "react";
import {
  LatencyTracker,
  buttonsToMask,
  classifyConnectionQuality,
  compactInputFrame,
  createClientId,
  decodePacket,
  encodePacket,
  makePingId,
  resolveBrowserWsUrl
} from "@iphone-shooter/networking";
import { INPUT_SEND_INTERVAL_MS, PROTOCOL_VERSION, now } from "@iphone-shooter/shared";
import type { ClientPacket, ConnectionPhase, ConnectionQuality, MotionSnapshot, ServerPacket } from "@iphone-shooter/types";
import type { ControllerModel } from "./useControllerModel";

const clientId = createClientId("controller");

interface ControllerSocketOptions {
  model: ControllerModel;
  getMotion: () => MotionSnapshot;
  batteryLevel: number | null;
}

export function useControllerSocket({ model, getMotion, batteryLevel }: ControllerSocketOptions) {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const sessionId = params.get("session") ?? "";
  const token = params.get("token") ?? "";
  const server = params.get("server");
  const batteryRef = useRef(batteryLevel);
  const [phase, setPhase] = useState<ConnectionPhase>(sessionId && token ? "connecting" : "error");
  const [quality, setQuality] = useState<ConnectionQuality>("offline");
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(sessionId && token ? null : "Missing QR pairing payload.");
  const [connected, setConnected] = useState(false);
  const { moveRef, buttonsRef, sensitivityRef, deadZoneRef, consumeLook } = model;

  useEffect(() => {
    batteryRef.current = batteryLevel;
  }, [batteryLevel]);

  useEffect(() => {
    if (!sessionId || !token) {
      return;
    }

    let disposed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer = 0;
    let pingTimer = 0;
    let qualityTimer = 0;
    let inputFrame = 0;
    let lastInputSentAt = 0;
    let sequence = 0;
    let lastMessageAt = now();
    let reconnectAttempt = 0;
    let joined = false;
    const latency = new LatencyTracker();
    const reconnectStorageKey = `iphone-shooter:reconnect:${sessionId}`;

    const connect = () => {
      setPhase(reconnectAttempt === 0 ? "connecting" : "reconnecting");
      ws = new WebSocket(resolveBrowserWsUrl(server));

      ws.addEventListener("open", () => {
        setError(null);
        const reconnectKey = window.localStorage.getItem(reconnectStorageKey) ?? undefined;
        const packet: ClientPacket = {
          v: PROTOCOL_VERSION,
          t: "controller:join",
          sessionId,
          token,
          clientId,
          ...(reconnectKey ? { reconnectKey } : {})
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

        const pumpInput = (timestamp: number) => {
          if (disposed) {
            return;
          }
          if (ws?.readyState === WebSocket.OPEN && joined && timestamp - lastInputSentAt >= INPUT_SEND_INTERVAL_MS) {
            lastInputSentAt = timestamp;
            const frame = compactInputFrame({
              sequence: sequence++,
              clientTime: now(),
              move: moveRef.current,
              look: consumeLook(),
              motion: getMotion(),
              buttonMask: buttonsToMask(buttonsRef.current),
              sensitivity: sensitivityRef.current,
              deadZone: deadZoneRef.current,
              batteryLevel: batteryRef.current
            });

            ws.send(
              encodePacket({
                v: PROTOCOL_VERSION,
                t: "controller:input",
                sessionId,
                frame
              })
            );
          }
          inputFrame = window.requestAnimationFrame(pumpInput);
        };

        inputFrame = window.requestAnimationFrame(pumpInput);
      });

      ws.addEventListener("message", (event) => {
        lastMessageAt = now();
        const packet = decodePacket(event.data) as ServerPacket | null;
        if (!packet) {
          return;
        }

        switch (packet.t) {
          case "controller:ready":
            window.localStorage.setItem(reconnectStorageKey, packet.reconnectKey);
            reconnectAttempt = 0;
            joined = true;
            setConnected(true);
            setPhase("connected");
            setQuality("excellent");
            break;
          case "pong":
            latency.add(now() - packet.clientTime);
            setPingMs(latency.average);
            break;
          case "error":
            setError(packet.message);
            setPhase("error");
            break;
          case "heartbeat":
          case "game:state":
          case "peer:status":
          case "game:session":
          case "controller:input":
            break;
          default:
            break;
        }
      });

      ws.addEventListener("close", () => {
        cleanupLoops();
        joined = false;
        if (disposed) {
          return;
        }
        setConnected(false);
        setQuality("offline");
        setPhase("reconnecting");
        reconnectAttempt += 1;
        reconnectTimer = window.setTimeout(connect, Math.min(5000, 350 + reconnectAttempt * 450));
      });

      ws.addEventListener("error", () => {
        setError("Connection interrupted.");
      });
    };

    const cleanupLoops = () => {
      window.clearInterval(pingTimer);
      window.cancelAnimationFrame(inputFrame);
    };

    connect();

    qualityTimer = window.setInterval(() => {
      const nextQuality = classifyConnectionQuality(latency.average, now() - lastMessageAt);
      setQuality(nextQuality);
      if (nextQuality === "offline") {
        setConnected(false);
      }
    }, 750);

    return () => {
      disposed = true;
      cleanupLoops();
      window.clearInterval(qualityTimer);
      window.clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [buttonsRef, consumeLook, deadZoneRef, getMotion, moveRef, sensitivityRef, server, sessionId, token]);

  return {
    sessionId,
    phase,
    quality,
    pingMs,
    error,
    connected
  };
}
