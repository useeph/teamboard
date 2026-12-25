/**
 * Custom Node server: runs Next.js (App Router) and Socket.IO on the same HTTP
 * server/port. A long-lived process is required for WebSockets, which is why
 * TeamBoard deploys as a Docker container (Render) rather than to serverless.
 */
import { createServer } from "node:http";
import next from "next";
import { Server } from "socket.io";
import { canAccessBoard } from "./src/lib/authz";
import { prisma } from "./src/lib/prisma";
import { boardRoom, setIo } from "./src/lib/realtime";
import { SESSION_COOKIE, parseCookies, verifySession } from "./src/lib/session";

const dev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT ?? 3000);
const hostname = process.env.HOST ?? "0.0.0.0";

async function main() {
  const app = next({ dev, hostname, port });
  const handle = app.getRequestHandler();
  await app.prepare();

  const httpServer = createServer((req, res) => {
    void handle(req, res);
  });

  const io = new Server(httpServer, {
    path: "/socket.io",
    // Let non-Socket.IO upgrade requests (Next dev HMR) through.
    destroyUpgrade: false,
  });
  setIo(io);

  // Authenticate every socket using the same httpOnly session cookie as the REST API.
  io.use((socket, nextFn) => {
    const cookies = parseCookies(socket.handshake.headers.cookie);
    const session = verifySession(cookies[SESSION_COOKIE]);
    if (!session) return nextFn(new Error("unauthorized"));
    socket.data.userId = session.sub;
    nextFn();
  });

  io.on("connection", (socket) => {
    socket.on("board:join", async (boardId: unknown, ack?: (res: { ok: boolean }) => void) => {
      if (typeof boardId !== "string") return ack?.({ ok: false });
      const board = await prisma.board.findUnique({
        where: { id: boardId },
        select: { ownerId: true, members: { select: { userId: true } } },
      });
      if (!canAccessBoard(board, socket.data.userId as string)) return ack?.({ ok: false });
      await socket.join(boardRoom(boardId));
      ack?.({ ok: true });
    });

    socket.on("board:leave", async (boardId: unknown) => {
      if (typeof boardId === "string") await socket.leave(boardRoom(boardId));
    });
  });

  if (dev) {
    const upgrade = (app as unknown as { getUpgradeHandler?: () => (...a: unknown[]) => void }).getUpgradeHandler?.();
    if (upgrade) {
      httpServer.on("upgrade", (req, socket, head) => {
        if (!req.url?.startsWith("/socket.io")) upgrade(req, socket, head);
      });
    }
  }

  httpServer.listen(port, hostname, () => {
    console.log(`> TeamBoard ready on http://localhost:${port} (${dev ? "development" : "production"})`);
  });

  const shutdown = () => {
    io.close();
    httpServer.close(() => {
      void prisma.$disconnect().finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
