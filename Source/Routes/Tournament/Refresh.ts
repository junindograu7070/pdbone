// ── /tournamentRefresh ────────────────────────────────────────────────────────
// Endpoint pensado pro botão "Atualizar" (F5) na aba de Torneios do cliente.
// Faz a mesma coisa que /tournamentGetList (mesma função GetTournamentList por
// baixo, então recém-criados aparecem e o CheckPhases/limpeza de fase roda
// igual), mas sem exigir sinceDate/untilDate — o cliente só quer "a lista
// atual, agora", sem ter que montar uma janela de datas pra isso.
// Carregado automaticamente pelo LoadRoutes em Server.ts (não precisa
// registrar em nenhum outro lugar).
// ─────────────────────────────────────────────────────────────────────────────

import { Router } from "express";
import j from "joi";
import { ValidateBody, ValidateHeaders } from "../../Modules/Middleware";
import { GetTournamentList } from "../../Backbone/Logic/TournamentList";

const App = Router();

const HeaderSchema = j
  .object({
    backbone_app_id: j.string().required().valid("8561191D-03B7-423E-B779-D2F6E77A3A45"),
    "x-unity-version": j.string().required(),
    access_token: j.string().required(),
  })
  .unknown(true);

const BodySchema = j
  .object({
    accessToken: j.string().required(),
    page: j.number().optional().default(1),
    maxResults: j.number().optional().default(50),
  })
  .unknown(true);

App.post("/tournamentRefresh", ValidateHeaders(HeaderSchema), ValidateBody(BodySchema), async (req, res) => {
  try {
    const Data = await GetTournamentList(
      (req.body.maxResults as number) || 50,
      (req.body.page as number) || 1,
      req.body.accessToken as string
    );
    res.status(200).json({ ...Data, refreshed: true, refreshedAt: new Date().toISOString() });
  } catch (err) {
    console.error("[tournamentRefresh] erro:", err);
    res.status(500).json({ error: "Refresh failed" });
  }
});

export default {
  App,
  DefaultAPI: "/api/v2",
};