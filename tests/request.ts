import type { Express } from "express";
import type { AddressInfo } from "node:net";

/** Tiny HTTP helper so tests don't need supertest. */
export default function request(app: Express) {
  return {
    async post(path: string, body: unknown) {
      const server = app.listen(0);
      const { port } = server.address() as AddressInfo;
      try {
        const res = await fetch(`http://127.0.0.1:${port}${path}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        return { status: res.status, body: await res.json() };
      } finally {
        server.close();
      }
    },
  };
}
