import { createChallengeMcpServer } from "./challenge-server";

const server = createChallengeMcpServer();

process.on("SIGINT", async () => {
  await server.close();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  await server.close();
  process.exit(0);
});

async function main() {
  await server.startStdio();
}

main().catch((err) => {
  console.error("[iep-mcp] failed to start:", err);
  process.exit(1);
});
