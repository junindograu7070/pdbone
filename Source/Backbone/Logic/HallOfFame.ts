import { BackboneUser } from "../../Models/BackboneUser";
import { Match } from "../../Models/Matches";
import { Tournament } from "../../Models/Tournament";
import { TournamentMatchStatus, TournamentPhaseType } from "../Config";

interface HallOfFameEntry {
  position: number;
  nick: string;
  userId: string;
  totalpoints: number;
  matchwins: number;
  matchloses: number;
  gamewins: number;
  gameloses: number;
  eliminatedInRound?: number; // Para brackets: rodada em que foi eliminado
  lastRoundReached?: number;   // Para brackets: última rodada alcançada
}

export interface HallOfFameResult {
  tournamentId: string;
  tournamentName: string;
  tournamentImage?: string;
  tournamentColor?: string;
  region: string;
  totalParticipants: number;
  topPlayers: HallOfFameEntry[];
  isBracket: boolean; // Indica se é torneio bracket ou roundrobin
}

/**
 * Busca o Top 10 de jogadores de um torneio finalizado para o Hall da Fama
 */
export async function GetHallOfFame(tournamentId: string): Promise<HallOfFameResult | null> {
  try {
    const TournamentIdStr = tournamentId.toString();

    // Busca o torneio
    const TournamentDoc = await Tournament.findOne({ TournamentId: TournamentIdStr }).lean();
    if (!TournamentDoc) {
      console.error(`Hall of Fame: Tournament ${TournamentIdStr} not found`);
      return null;
    }

    // Pega a última fase do torneio
    const FinalPhaseId = TournamentDoc.Phases.length;
    const PhaseConfig = TournamentDoc.Phases[FinalPhaseId - 1];
    const PhaseTypeNum = Number(PhaseConfig?.PhaseType) || TournamentPhaseType.SingleEliminationBracket;
    const PhaseType = TournamentPhaseType[PhaseTypeNum] as keyof typeof TournamentPhaseType;
    
    // Detecta se é bracket (eliminação) ou roundrobin/arena (por pontos)
    const IsBracket = PhaseType === "SingleEliminationBracket" || PhaseType === "DoubleEliminationBracket";

    // Busca todas as partidas da fase final
    const AllMatches = await Match.find({
      tournamentid: TournamentIdStr,
      phaseid: FinalPhaseId,
    }).lean();

    // Busca todos os usuários que participaram do torneio
    const AllBackboneUsers = await BackboneUser.find({
      [`Tournaments.${TournamentIdStr}`]: { $exists: true },
    })
      .select("UserId Username Tournaments TournamentsWon")
      .lean();

    const UserMap = new Map<string, any>();
    for (const BBUser of AllBackboneUsers) {
      try {
        const TournamentData = (BBUser.Tournaments as any).get
          ? (BBUser.Tournaments as any).get(TournamentIdStr)
          : (BBUser.Tournaments as any)[TournamentIdStr];

        if (TournamentData) {
          UserMap.set(BBUser.UserId, {
            user: BBUser,
            tournamentData: TournamentData,
          });
        }
      } catch (err) {
        console.error(`Hall of Fame: Error getting data for ${BBUser.Username}:`, err);
        continue;
      }
    }

    // Mapa para calcular estatísticas por equipe/party
    const TeamScoreMap = new Map<string, any>();

    // Processa todas as partidas para calcular estatísticas
    for (const MatchDoc of AllMatches) {
      if (!MatchDoc.users || MatchDoc.users.length === 0) continue;

      const TeamMap = new Map<string, any[]>();
      for (const User of MatchDoc.users) {
        const TeamId = User["@team-id"];
        if (!TeamId) continue;

        if (!TeamMap.has(TeamId)) {
          TeamMap.set(TeamId, []);
        }
        TeamMap.get(TeamId)!.push(User);
      }

      for (const [TeamId, TeamUsers] of TeamMap.entries()) {
        if (TeamUsers.length === 0) continue;

        let PartyLeaderUserId = TeamUsers[0]["@user-id"];
        const PartyLeaderData = UserMap.get(PartyLeaderUserId);

        // Identifica o líder da party
        for (const TeamUser of TeamUsers) {
          const UserId = TeamUser["@user-id"];
          const UserData = UserMap.get(UserId);

          if (UserData && UserData.tournamentData.PartyMembers && UserData.tournamentData.PartyMembers.length > 0) {
            const Leader = UserData.tournamentData.PartyMembers.find((pm: any) => pm.IsPartyLeader === true);
            if (Leader) {
              PartyLeaderUserId = Leader.UserId;
            }
            break;
          }
        }

        const PartyId = PartyLeaderData?.tournamentData?.InviteId?.toString() || TeamId;

        if (!TeamScoreMap.has(PartyId)) {
          TeamScoreMap.set(PartyId, {
            partyId: PartyId,
            leaderUserId: PartyLeaderUserId,
            nick: TeamUsers[0]["@nick"],
            totalpoints: 0,
            matchwins: 0,
            matchloses: 0,
            gamewins: 0,
            gameloses: 0,
            totalrounds: 0,
            lastRoundReached: 0,      // Última rodada que participou
            eliminatedInRound: 0,     // Rodada em que foi eliminado
          });
        }

        const ScoreEntry = TeamScoreMap.get(PartyId);

        // Atualiza a última rodada alcançada
        if (MatchDoc.roundid > ScoreEntry.lastRoundReached) {
          ScoreEntry.lastRoundReached = MatchDoc.roundid;
        }

        // Se a partida está encerrada, conta as estatísticas
        if (
          MatchDoc.status === TournamentMatchStatus.Closed ||
          MatchDoc.status === TournamentMatchStatus.GameFinished
        ) {
          ScoreEntry.totalrounds += 1;

          let IsWinner = TeamUsers.some((u) => u["@match-winner"] === "1");

          // Verifica no histórico do usuário se não encontrou winner na partida
          if (!IsWinner) {
            for (const TeamUser of TeamUsers) {
              const UserId = TeamUser["@user-id"];
              const UserData = UserMap.get(UserId);

              if (UserData && UserData.tournamentData.UserMatches) {
                const UserMatch = UserData.tournamentData.UserMatches.find((um: any) => um.id === MatchDoc.id);
                if (UserMatch && UserMatch.users) {
                  const MatchUser = UserMatch.users.find((u: any) => u["@user-id"] === UserId);
                  if (MatchUser && MatchUser["@match-winner"] === "1") {
                    IsWinner = true;
                    break;
                  }
                }
              }
            }
          }

          const TeamScore = parseInt(TeamUsers[0]["@team-score"] || "0");
          const UserScore = parseInt(TeamUsers[0]["@user-score"] || "0");
          const ActualScore = Math.max(TeamScore, UserScore);
          const MatchPoints = parseInt(TeamUsers[0]["@match-points"] || "0");

          if (IsWinner) {
            ScoreEntry.matchwins += 1;
            ScoreEntry.totalpoints += MatchPoints > 0 ? MatchPoints : 1;
            ScoreEntry.gamewins += ActualScore > 0 ? ActualScore : 1;
          } else {
            ScoreEntry.matchloses += 1;
            
            // Em brackets, marca a rodada de eliminação (apenas a primeira derrota)
            if (IsBracket && ScoreEntry.eliminatedInRound === 0) {
              ScoreEntry.eliminatedInRound = MatchDoc.roundid;
            }

            // Calcula score do oponente
            let OpponentScore = 0;
            for (const [OtherTeamId, OtherTeamUsers] of TeamMap.entries()) {
              if (OtherTeamId !== TeamId) {
                const OtherIsWinner = OtherTeamUsers.some((u) => u["@match-winner"] === "1");
                if (OtherIsWinner) {
                  const OtherTeamScore = parseInt(OtherTeamUsers[0]["@team-score"] || "0");
                  const OtherUserScore = parseInt(OtherTeamUsers[0]["@user-score"] || "0");
                  OpponentScore = Math.max(OtherTeamScore, OtherUserScore);
                  break;
                }
              }
            }

            ScoreEntry.gameloses += OpponentScore > 0 ? OpponentScore : 1;
          }
        }
      }
    }

    // Converte para array e ordena
    const Scores = Array.from(TeamScoreMap.values());

    // Ordena de acordo com o tipo de torneio
    if (IsBracket) {
      // BRACKETS: Ordena por última rodada alcançada (quanto maior melhor)
      // Depois por vitórias, depois por derrotas
      Scores.sort((a, b) => {
        // Quem chegou mais longe fica em melhor posição
        if (b.lastRoundReached !== a.lastRoundReached) {
          return b.lastRoundReached - a.lastRoundReached;
        }
        // Se chegaram na mesma rodada, vê quem venceu mais
        if (b.matchwins !== a.matchwins) return b.matchwins - a.matchwins;
        // Se empatado, vê quem perdeu menos
        if (a.matchloses !== b.matchloses) return a.matchloses - b.matchloses;
        // Por fim, game wins
        if (b.gamewins !== a.gamewins) return b.gamewins - a.gamewins;
        return 0;
      });
    } else {
      // ROUNDROBIN/ARENA: Ordena por pontos
      Scores.sort((a, b) => {
        if (b.totalpoints !== a.totalpoints) return b.totalpoints - a.totalpoints;
        if (b.matchwins !== a.matchwins) return b.matchwins - a.matchwins;
        if (a.matchloses !== b.matchloses) return a.matchloses - b.matchloses;
        if (b.gamewins !== a.gamewins) return b.gamewins - a.gamewins;
        if (a.gameloses !== b.gameloses) return a.gameloses - b.gameloses;
        return 0;
      });
    }

    // Pega o Top 10
    const Top10 = Scores.slice(0, 10);

    // Formata os dados para o Hall da Fama
    const topPlayers: HallOfFameEntry[] = Top10.map((score, index) => ({
      position: index + 1,
      nick: score.nick,
      userId: score.leaderUserId,
      totalpoints: score.totalpoints,
      matchwins: score.matchwins,
      matchloses: score.matchloses,
      gamewins: score.gamewins,
      gameloses: score.gameloses,
      eliminatedInRound: score.eliminatedInRound,
      lastRoundReached: score.lastRoundReached,
    }));

    return {
      tournamentId: TournamentIdStr,
      tournamentName: TournamentDoc.TournamentName,
      tournamentImage: TournamentDoc.TournamentImage,
      tournamentColor: TournamentDoc.TournamentColor,
      region: TournamentDoc.Region,
      totalParticipants: AllBackboneUsers.length,
      topPlayers,
      isBracket: IsBracket,
    };
  } catch (err) {
    console.error("Hall of Fame: Error fetching data:", err);
    return null;
  }
}
