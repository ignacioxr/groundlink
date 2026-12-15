import net from "node:net";

const MAX_CLIENT_BUFFER_BYTES = 64 * 1024;

export type CotServer = {
  broadcast: (xml: string) => void;
  close: () => Promise<void>;
};

type ServerOptions = {
  port: number;
  onClient: (send: (xml: string) => void) => void;
};

function writeTo(socket: net.Socket, xml: string): void {
  if (socket.destroyed || socket.writableLength > MAX_CLIENT_BUFFER_BYTES) return;

  socket.write(`${xml}\n`);
}

export function createCotServer({ port, onClient }: ServerOptions): CotServer {
  const clients = new Set<net.Socket>();

  const server = net.createServer((socket) => {
    const peer = `${socket.remoteAddress}:${socket.remotePort}`;

    clients.add(socket);
    socket.setNoDelay(true);
    console.log(`[cot] client connected ${peer} (${clients.size} total)`);

    socket.on("data", () => {});
    socket.on("error", (err) => console.error(`[cot] client ${peer} error:`, err.message));
    socket.on("close", () => {
      clients.delete(socket);
      console.log(`[cot] client disconnected ${peer} (${clients.size} total)`);
    });

    onClient((xml) => writeTo(socket, xml));
  });

  server.listen(port, () => console.log(`[cot] listening on tcp://0.0.0.0:${port}`));

  return {
    broadcast: (xml) => {
      for (const socket of clients) writeTo(socket, xml);
    },
    close: () =>
      new Promise((resolve) => {
        for (const socket of clients) socket.destroy();
        server.close(() => resolve());
      }),
  };
}