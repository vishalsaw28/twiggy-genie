import app, { db, env } from "./index.js";

const server = app.listen(env.API_PORT, () =>
  console.info("Twiggy API listening on port", env.API_PORT),
);
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => server.close(() => void db.$disconnect()));
