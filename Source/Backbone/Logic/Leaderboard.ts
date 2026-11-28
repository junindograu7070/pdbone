import { BackboneUser } from "../../Models/BackboneUser";

export interface LeaderboardEntry {
  position: number;
  username: string;
  userId: string;
  tournamentsWon: number;
}

export interface LeaderboardResult {
  topPlayers: LeaderboardEntry[];
  totalPlayers: number;
  generatedAt: Date;
}

/**
 * Busca o Top jogadores por número de torneios vencidos
 */
export async function GetLeaderboard(limit: number = 10): Promise<LeaderboardResult> {
  try {
    // Busca todos os usuários que venceram pelo menos 1 torneio
    const users = await BackboneUser.find({
      TournamentsWon: { $gt: 0 },
    })
      .select("Username UserId TournamentsWon")
      .sort({ TournamentsWon: -1, Username: 1 }) // Ordena por vitórias (maior primeiro), depois por nome
      .limit(limit)
      .lean();

    // Conta o total de jogadores com vitórias
    const totalPlayers = await BackboneUser.countDocuments({
      TournamentsWon: { $gt: 0 },
    });

    // Formata os dados
    const topPlayers: LeaderboardEntry[] = users.map((user, index) => ({
      position: index + 1,
      username: user.Username,
      userId: user.UserId,
      tournamentsWon: user.TournamentsWon,
    }));

    return {
      topPlayers,
      totalPlayers,
      generatedAt: new Date(),
    };
  } catch (err) {
    console.error("Leaderboard: Error fetching data:", err);
    throw err;
  }
}

/**
 * Busca a posição de um jogador específico no ranking global
 */
export async function GetPlayerRank(userId: string): Promise<{
  position: number;
  username: string;
  tournamentsWon: number;
  totalPlayers: number;
} | null> {
  try {
    const user = await BackboneUser.findOne({ UserId: userId })
      .select("Username UserId TournamentsWon")
      .lean();

    if (!user || user.TournamentsWon === 0) {
      return null;
    }

    // Conta quantos jogadores têm mais vitórias
    const playersAbove = await BackboneUser.countDocuments({
      TournamentsWon: { $gt: user.TournamentsWon },
    });

    // Conta o total de jogadores com vitórias
    const totalPlayers = await BackboneUser.countDocuments({
      TournamentsWon: { $gt: 0 },
    });

    return {
      position: playersAbove + 1,
      username: user.Username,
      tournamentsWon: user.TournamentsWon,
      totalPlayers,
    };
  } catch (err) {
    console.error("Leaderboard: Error fetching player rank:", err);
    return null;
  }
}
