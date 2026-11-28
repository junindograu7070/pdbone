import { Router } from "express";
import j from "joi";
import { ValidateBody, ValidateHeaders } from "../../Modules/Middleware";
import { GetHallOfFame } from "../../Backbone/Logic/HallOfFame";
import { SendHallOfFameToDiscord } from "../../Modules/Discord";

const App = Router();

const HallOfFameHeadersSchema = j
  .object({
    backbone_app_id: j.string().required().valid("8561191D-03B7-423E-B779-D2F6E77A3A45"),
    "x-unity-version": j.string().required(),
    access_token: j.string().required(),
  })
  .unknown(true);

const HallOfFameBodySchema = j
  .object({
    tournamentId: j.string().required(),
  })
  .unknown(true);

const SendHallOfFameBodySchema = j
  .object({
    tournamentId: j.string().required(),
  })
  .unknown(true);

/**
 * GET /api/v1/getHallOfFame
 * Retorna os dados do Hall da Fama de um torneio
 */
App.post(
  "/getHallOfFame",
  ValidateHeaders(HallOfFameHeadersSchema),
  ValidateBody(HallOfFameBodySchema),
  async (req, res) => {
    try {
      const hallOfFame = await GetHallOfFame(req.body.tournamentId);

      if (!hallOfFame) {
        return res.status(404).json({
          error: "Tournament not found or no data available",
        });
      }

      res.status(200).json(hallOfFame);
    } catch (err) {
      console.error("Error in getHallOfFame route:", err);
      res.status(500).json({
        error: "Internal server error",
        message: String(err),
      });
    }
  }
);

/**
 * POST /api/v1/sendHallOfFame
 * Envia o Hall da Fama de um torneio para o Discord
 */
App.post(
  "/sendHallOfFame",
  ValidateHeaders(HallOfFameHeadersSchema),
  ValidateBody(SendHallOfFameBodySchema),
  async (req, res) => {
    try {
      const success = await SendHallOfFameToDiscord(req.body.tournamentId);

      if (success) {
        res.status(200).json({
          success: true,
          message: "Hall of Fame sent to Discord successfully",
        });
      } else {
        res.status(500).json({
          success: false,
          error: "Failed to send Hall of Fame to Discord",
        });
      }
    } catch (err) {
      console.error("Error in sendHallOfFame route:", err);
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
