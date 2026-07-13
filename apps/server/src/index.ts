import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { resolve } from "node:path";
import { config } from "dotenv";
import { nanoid } from "nanoid";
import QRCode from "qrcode";
import { WebSocket, WebSocketServer } from "ws";
import {
  classifyConnectionQuality,
  decodePacket,
  encodePacket
} from "@iphone-shooter/networking";
import {
  DEFAULT_CONTROLLER_PORT,
  DEFAULT_SERVER_PORT,
  HEARTBEAT_INTERVAL_MS,
  PEER_TIMEOUT_MS,
  PROTOCOL_VERSION,
  SESSION_TTL_MS,
  isValidSessionId,
  now
} from "@iphone-shooter/shared";
import type { ClientPacket, GameStateSnapshot, PairingSession, PeerStatus, ServerPacket, SessionRole } from "@iphone-shooter/types";

config({ path: resolve(process.cwd(), ".env") });
config({ path: resolve(process.cwd(), "../../.env") });

const port = parsePort(process.env.SERVER_PORT, DEFAULT_SERVER_PORT);
const publicHost = process.env.PUBLIC_HOST ?? findLanAddress() ?? "localhost";
const controllerOrigin = trimTrailingSlash(
  process.env.CONTROLLER_ORIGIN ?? `http://${publicHost}:${DEFAULT_CONTROLLER_PORT}`
);
const serverHttpOrigin = trimTrailingSlash(process.env.PUBLIC_HTTP_ORIGIN ?? `http://${publicHost}:${port}`);
const publicWsUrl = process.env.PUBLIC_WS_URL ?? `ws://${publicHost}:${port}/ws`;

interface Peer {
  ws: WebSocket;
  role: SessionRole;
  clientId: string;
  lastSeen: number;
  pingMs: number | null;
  batteryLevel: number | null;
}

interface Session {
  sessionId: string;
  token: string;
  reconnectKey: string;
  createdAt: number;
  expiresAt: number;
  lastActivity: number;
  controllerUrl: string;
  lastSnapshot: GameStateSnapshot | null;
  game: Peer | null;
  controller: Peer | null;
}

const sessions = new Map<string, Session>();
const peers = new WeakMap<WebSocket, Peer>();

const httpServer = createServer(async (request, response) => {
  const requestUrl = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
  setCors(response);

  if (request.method === "OPTIONS") {
    response.writeHead(204);
    response.end();
    return;
  }

  if (requestUrl.pathname === "/health") {
    writeJson(response, 200, {
      ok: true,
      sessions: sessions.size,
      publicHost,
      publicWsUrl
    });
    return;
  }

  const qrMatch = requestUrl.pathname.match(/^\/qr\/([^/]+)\.svg$/);
  if (request.method === "GET" && qrMatch) {
    const sessionId = qrMatch[1] ?? "";
    const token = requestUrl.searchParams.get("token") ?? "";
    const session = sessions.get(sessionId);

    if (!session || session.token !== token) {
      writeJson(response, 404, { ok: false, error: "Invalid or expired session" });
      return;
    }

    const svg = await QRCode.toString(session.controllerUrl, {
      type: "svg",
      margin: 1,
      color: {
        dark: "#101216",
        light: "#f8fafc"
      }
    });

    response.writeHead(200, {
      "content-type": "image/svg+xml; charset=utf-8",
      "cache-control": "no-store"
    });
    response.end(svg);
    return;
  }

  const sessionMatch = requestUrl.pathname.match(/^\/session\/([^/]+)$/);
  if (request.method === "GET" && sessionMatch) {
    const session = sessions.get(sessionMatch[1] ?? "");
    if (!session) {
      writeJson(response, 404, { ok: false });
      return;
    }

    writeJson(response, 200, {
      ok: true,
      sessionId: session.sessionId,
      expiresAt: session.expiresAt,
      gameConnected: session.game?.ws.readyState === WebSocket.OPEN,
      controllerConnected: session.controller?.ws.readyState === WebSocket.OPEN
    });
    return;
  }

  writeJson(response, 404, {
    ok: false,
    message: "iPhone Shooter session broker"
  });
});

const wss = new WebSocketServer({
  server: httpServer,
  path: "/ws",
  perMessageDeflate: false
});

wss.on("connection", (ws) => {
  ws.on("message", (message) => {
    const packet = decodePacket(message.toString());
    if (!packet) {
      sendError(ws, "bad-packet", "Could not decode packet.");
      return;
    }
    handlePacket(ws, packet as ClientPacket);
  });

  ws.on("close", () => {
    handleClose(ws);
  });

  ws.on("error", () => {
    handleClose(ws);
  });
});

function handlePacket(ws: WebSocket, packet: ClientPacket) {
  const peer = peers.get(ws);
  if (peer) {
    peer.lastSeen = now();
  }

  switch (packet.t) {
    case "game:create":
      createGameSession(ws, packet);
      break;
    case "controller:join":
      joinController(ws, packet);
      break;
    case "controller:input":
      forwardControllerInput(ws, packet);
      break;
    case "game:state":
      forwardGameState(ws, packet);
      break;
    case "ping":
      send(ws, {
        v: PROTOCOL_VERSION,
        t: "pong",
        id: packet.id,
        clientTime: packet.clientTime,
        serverTime: now()
      });
      break;
    case "pong":
      break;
    default:
      sendError(ws, "bad-packet", "Unsupported packet type.");
  }
}

function createGameSession(ws: WebSocket, packet: Extract<ClientPacket, { t: "game:create" }>) {
  const sessionId = nanoid(12);
  const token = nanoid(32);
  const expiresAt = now() + SESSION_TTL_MS;
  const requestedControllerOrigin = normalizeHttpOrigin(packet.controllerOrigin);
  const origin = requestedControllerOrigin ?? controllerOrigin;
  const controllerUrl = buildControllerUrl(origin, sessionId, token);
  const gamePeer: Peer = {
    ws,
    role: "game",
    clientId: packet.clientId,
    lastSeen: now(),
    pingMs: null,
    batteryLevel: null
  };
  const session: Session = {
    sessionId,
    token,
    reconnectKey: nanoid(32),
    createdAt: now(),
    expiresAt,
    lastActivity: now(),
    controllerUrl,
    lastSnapshot: null,
    game: gamePeer,
    controller: null
  };

  sessions.set(sessionId, session);
  peers.set(ws, gamePeer);

  const pairingSession: PairingSession = {
    sessionId,
    token,
    controllerUrl,
    qrSvgUrl: `${serverHttpOrigin}/qr/${sessionId}.svg?token=${encodeURIComponent(token)}`,
    expiresAt
  };

  send(ws, {
    v: PROTOCOL_VERSION,
    t: "game:session",
    session: pairingSession
  });

  sendPeerStatus(session, "controller");
}

function joinController(ws: WebSocket, packet: Extract<ClientPacket, { t: "controller:join" }>) {
  if (!isValidSessionId(packet.sessionId)) {
    sendError(ws, "bad-session", "Malformed session id.");
    return;
  }

  const session = sessions.get(packet.sessionId);
  if (!session) {
    sendError(ws, "bad-session", "Session does not exist or has expired.");
    return;
  }
  if (session.token !== packet.token) {
    sendError(ws, "bad-token", "Pairing token rejected.");
    return;
  }

  const existing = session.controller;
  if (existing && existing.ws !== ws && existing.ws.readyState === WebSocket.OPEN) {
    existing.ws.close(4000, "Controller replaced by a newer connection.");
  }

  const reconnectKey = packet.reconnectKey === session.reconnectKey ? session.reconnectKey : nanoid(32);
  session.reconnectKey = reconnectKey;
  session.controller = {
    ws,
    role: "controller",
    clientId: packet.clientId,
    lastSeen: now(),
    pingMs: null,
    batteryLevel: null
  };
  session.lastActivity = now();
  peers.set(ws, session.controller);

  send(ws, {
    v: PROTOCOL_VERSION,
    t: "controller:ready",
    sessionId: session.sessionId,
    reconnectKey
  });

  if (session.lastSnapshot) {
    send(ws, {
      v: PROTOCOL_VERSION,
      t: "game:state",
      sessionId: session.sessionId,
      snapshot: session.lastSnapshot
    });
  }

  sendPeerStatus(session, "controller");
}

function forwardControllerInput(ws: WebSocket, packet: Extract<ClientPacket, { t: "controller:input" }>) {
  const session = sessions.get(packet.sessionId);
  if (!session || session.controller?.ws !== ws) {
    sendError(ws, "bad-session", "Controller is not paired with this session.");
    return;
  }

  session.lastActivity = now();
  session.controller.lastSeen = now();
  session.controller.batteryLevel = packet.frame.batteryLevel;

  if (session.game?.ws.readyState === WebSocket.OPEN) {
    send(session.game.ws, packet);
  }
}

function forwardGameState(ws: WebSocket, packet: Extract<ClientPacket, { t: "game:state" }>) {
  const session = sessions.get(packet.sessionId);
  if (!session || session.game?.ws !== ws) {
    sendError(ws, "bad-session", "Game is not attached to this session.");
    return;
  }

  session.lastActivity = now();
  session.lastSnapshot = packet.snapshot;

  if (session.controller?.ws.readyState === WebSocket.OPEN) {
    send(session.controller.ws, packet);
  }
}

function handleClose(ws: WebSocket) {
  const peer = peers.get(ws);
  if (!peer) {
    return;
  }

  for (const session of sessions.values()) {
    if (session.game?.ws === ws) {
      session.game = null;
      sendPeerStatus(session, "game");
      continue;
    }
    if (session.controller?.ws === ws) {
      session.controller = null;
      sendPeerStatus(session, "controller");
    }
  }
}

function sendPeerStatus(session: Session, role: SessionRole) {
  const peer = role === "game" ? session.game : session.controller;
  const connected = peer?.ws.readyState === WebSocket.OPEN;
  const status: PeerStatus = {
    role,
    connected,
    quality: connected ? classifyConnectionQuality(peer.pingMs, now() - peer.lastSeen) : "offline",
    pingMs: peer?.pingMs ?? null,
    batteryLevel: role === "controller" ? peer?.batteryLevel ?? null : null
  };

  const packet: ServerPacket = {
    v: PROTOCOL_VERSION,
    t: "peer:status",
    sessionId: session.sessionId,
    status
  };

  if (session.game?.ws.readyState === WebSocket.OPEN) {
    send(session.game.ws, packet);
  }
  if (session.controller?.ws.readyState === WebSocket.OPEN) {
    send(session.controller.ws, packet);
  }
}

function send(ws: WebSocket, packet: ServerPacket | ClientPacket) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(encodePacket(packet));
  }
}

function sendError(ws: WebSocket, code: Extract<ServerPacket, { t: "error" }>["code"], message: string) {
  send(ws, {
    v: PROTOCOL_VERSION,
    t: "error",
    code,
    message
  });
}

setInterval(() => {
  const currentTime = now();
  for (const session of sessions.values()) {
    for (const peer of [session.game, session.controller]) {
      if (!peer || peer.ws.readyState !== WebSocket.OPEN) {
        continue;
      }
      if (currentTime - peer.lastSeen > PEER_TIMEOUT_MS) {
        peer.ws.terminate();
        continue;
      }
      send(peer.ws, {
        v: PROTOCOL_VERSION,
        t: "heartbeat",
        serverTime: currentTime
      });
    }

    if (currentTime > session.expiresAt || currentTime - session.lastActivity > SESSION_TTL_MS) {
      session.game?.ws.close(4001, "Session expired.");
      session.controller?.ws.close(4001, "Session expired.");
      sessions.delete(session.sessionId);
    }
  }
}, HEARTBEAT_INTERVAL_MS);

httpServer.listen(port, "0.0.0.0", () => {
  console.log(`[server] ws: ${publicWsUrl}`);
  console.log(`[server] controller origin: ${controllerOrigin}`);
  console.log(`[server] listening on 0.0.0.0:${port}`);
});

function buildControllerUrl(origin: string, sessionId: string, token: string) {
  const url = new URL(origin);
  url.searchParams.set("session", sessionId);
  url.searchParams.set("token", token);
  url.searchParams.set("server", publicWsUrl);
  return url.toString();
}

function normalizeHttpOrigin(value: string | undefined) {
  if (!value) {
    return null;
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return trimTrailingSlash(parsed.toString());
  } catch {
    return null;
  }
}

function parsePort(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  if (Number.isInteger(parsed) && parsed > 0 && parsed < 65536) {
    return parsed;
  }
  return fallback;
}

function findLanAddress() {
  for (const networkInterface of Object.values(networkInterfaces())) {
    for (const entry of networkInterface ?? []) {
      if (entry.family === "IPv4" && !entry.internal) {
        return entry.address;
      }
    }
  }
  return null;
}

function trimTrailingSlash(value: string) {
  return value.replace(/\/$/, "");
}

function setCors(response: Parameters<typeof writeJson>[0]) {
  response.setHeader("access-control-allow-origin", "*");
  response.setHeader("access-control-allow-methods", "GET,OPTIONS");
  response.setHeader("access-control-allow-headers", "content-type");
}

function writeJson(response: import("node:http").ServerResponse, status: number, payload: unknown) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  });
  response.end(JSON.stringify(payload));
}
