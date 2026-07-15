/**
 * Prisma config used ONLY inside the production image, by the isolated CLI at
 * /opt/prisma (see Dockerfile). Absolute paths because the CLI runs with
 * cwd=/opt/prisma while the schema lives with the app at /app.
 *
 * No `dotenv` import here: in the container, env vars come from Swarm/Docker.
 */
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "/app/prisma/schema.prisma",
  migrations: {
    path: "/app/prisma/migrations",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
});
