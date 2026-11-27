/*
 * Web service de exemplo.
 *
 * Não é um "hello world": ele devolve o que seria preciso para diagnosticar
 * a plataforma de fora. O nome do contêiner diz em qual instância a
 * requisição caiu; `viaCloudflare` diz se o tráfego passou pela borda ou
 * chegou direto na origem (o que seria um furo); e o contador por contêiner
 * torna visível um balanceamento que não está balanceando.
 */
const http = require("http");
const os = require("os");

const started = new Date().toISOString();
let requests = 0;

const server = http.createServer((req, res) => {
  requests++;

  // O health check tem de ser barato e não depender de mais nada: a
  // plataforma o chama antes de trocar o contêiner antigo pelo novo.
  if (req.url === "/health") {
    res.writeHead(200, { "content-type": "text/plain" });
    return res.end("ok");
  }

  res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify({
    produto: "web service",
    container: os.hostname(),
    commit: process.env.FLATSHIP_COMMIT ?? null,
    noAr: started,
    requisicoesNesteContainer: requests,
    viaCloudflare: Boolean(req.headers["cf-ray"]),
    ipDoCliente: req.headers["cf-connecting-ip"] ?? req.headers["x-forwarded-for"] ?? null,
    rota: req.url,
  }, null, 2));
});

const port = Number(process.env.PORT ?? 3000);
server.listen(port, () => console.log(`web service ouvindo em ${port}`));

/*
 * Encerrar limpo importa: a plataforma manda SIGTERM e espera. Um processo
 * que o ignora é morto à força, e requisições em andamento morrem com ele.
 */
process.on("SIGTERM", () => {
  console.log("SIGTERM recebido, parando de aceitar conexões");
  server.close(() => process.exit(0));
});
