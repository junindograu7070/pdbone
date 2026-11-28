// Source/index.ts
import "dotenv/config"; // Carrega as variáveis imediatamente

// Rede de segurança: um erro não tratado em qualquer lugar (ex: uma interação do
// Discord expirada) não deve derrubar o servidor de torneios inteiro.
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled rejection:", reason);
});
process.on("uncaughtException", (err) => {
  console.error("Uncaught exception:", err);
});

import "./Handlers/Server"; // Se estiver usando CommonJS, remova o .js