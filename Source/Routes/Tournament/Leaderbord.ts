import { Router } from "express";
import j from "joi";
import { ValidateBody, ValidateHeaders } from "../../Modules/Middleware";
import { GetLeaderboard, GetPlayerRank } from "../../Backbone/Logic/Leaderboard";
import { SendLeaderboardToDiscord } from "../../Modules/Discord";

const App = Router();

const LeaderboardHeadersSchema = j
  .object({
    backbone_app_id: j.string().required().valid("8561191D-03B7-423E-B779-D2F6E77A3A45"),
    "x-unity-version": j.string().required(),
    access_token: j.string().required(),
  })
  .unknown(true);

const GetLeaderboardBodySchema = j
  .object({
    limit: j.number().optional().min(1).max(100).default(10),
  })
  .unknown(true);

const GetPlayerRankBodySchema = j
  .object({
    userId: j.string().required(),
  })
  .unknown(true);

const SendLeaderboardBodySchema = j
  .object({
    limit: j.number().optional().min(1).max(10).default(10),
  })
  .unknown(true);

/**
 * POST /api/v1/getLeaderboard
 * Retorna o ranking global de jogadores por vitórias em torneios
 */
App.post(
  "/getLeaderboard",
  ValidateHeaders(LeaderboardHeadersSchema),
  ValidateBody(GetLeaderboardBodySchema),
  async (req, res) => {
    try {
      const limit = req.body.limit || 10;
      const leaderboard = await GetLeaderboard(limit);

      res.status(200).json(leaderboard);
    } catch (err) {
      console.error("Error in getLeaderboard route:", err);
      res.status(500).json({
        error: "Internal server error",
        message: String(err),
      });
    }
  }
);

/**
 * POST /api/v1/getPlayerRank
 * Retorna a posição de um jogador específico no ranking global
 */
App.post(
  "/getPlayerRank",
  ValidateHeaders(LeaderboardHeadersSchema),
  ValidateBody(GetPlayerRankBodySchema),
  async (req, res) => {
    try {
      const playerRank = await GetPlayerRank(req.body.userId);

      if (!playerRank) {
        return res.status(404).json({
          error: "Player not found or has no tournament wins",
        });
      }

      res.status(200).json(playerRank);
    } catch (err) {
      console.error("Error in getPlayerRank route:", err);
      res.status(500).json({
        error: "Internal server error",
        message: String(err),
      });
    }
  }
);

/**
 * POST /api/v1/sendLeaderboard
 * Envia o leaderboard para o Discord
 */
App.post(
  "/sendLeaderboard",
  ValidateHeaders(LeaderboardHeadersSchema),
  ValidateBody(SendLeaderboardBodySchema),
  async (req, res) => {
    try {
      const limit = req.body.limit || 10;
      const success = await SendLeaderboardToDiscord(limit);

      if (success) {
        res.status(200).json({
          success: true,
          message: "Leaderboard sent to Discord successfully",
        });
      } else {
        res.status(500).json({
          success: false,
          error: "Failed to send Leaderboard to Discord",
        });
      }
    } catch (err) {
      console.error("Error in sendLeaderboard route:", err);
      res.status(500).json({
        success: false,
        error: "Internal server error",
        message: String(err),
      });
    }
  }
);

export default {
  App,
  DefaultAPI: "/api/v1",
};
