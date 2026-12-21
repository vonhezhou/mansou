import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { Application } from "../application.js";
import { searchStream } from "./searchStream.js";

export async function registerSourceSpeedRoutes(
  app: FastifyInstance,
  { sourceSpeed }: Pick<Application, "sourceSpeed">,
) {
  app.get("/settings/source-speed", async () => sourceSpeed.settings());
  app.put("/settings/source-speed", async (request) => {
    const { enabled } = z.object({ enabled: z.boolean() }).strict().parse(request.body);
    return sourceSpeed.configure(enabled);
  });
  app.post("/sources/speed", async (request, reply) => {
    const body = z
      .object({
        kind: z.enum(["comic", "novel"]),
        sourceKeys: z.array(z.string().min(1).max(500)).min(1).max(2000),
        keyword: z.string().trim().min(1).max(100),
      })
      .strict()
      .parse(request.body);
    return searchStream(reply, (signal, send) =>
      sourceSpeed.run(body.kind, body.sourceKeys, body.keyword, signal, send),
    );
  });
}
