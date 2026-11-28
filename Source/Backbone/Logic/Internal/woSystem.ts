// ── Sistema de W.O. (Walkover) ─────────────────────────────────────────────────
// Se um jogador (ou time) fica sozinho numa match sem adversário aparecer, ele
// recebe W.O. e avança pro próximo round automaticamente, em vez de a match
// ficar pendurada esperando um oponente que nunca vai chegar.
//
// Tempo de espera: 3 minutos no round 1, +1 minuto por round adicional.
//   Round 1 = 3min, Round 2 = 4min, Round 3 = 5min, ... Round 9 = 11min.
// A ideia é dar mais tempo em rounds avançados, onde já sobrou menos gente
// pra formar as próximas partidas e a espera natural tende a ser maior.
//
// É chamado a cada CheckPhases (ver Phase.ts), então roda no mesmo intervalo
// que o resto do processamento de fase — não precisa de loop próprio.
// ─────────────────────────────────────────────────────────────────────────────

import { TournamentMatchStatus, TournamentStatus } from "../../Config";
import { BackboneUser } from "../../../Models/BackboneUser";
import { ITournament } from "../../../Models/Tournament";
import { Match } from "../../../Models/Matches";

const WO_BASE_MINUTES = 3; // tempo base de espera no round 1

export function GetWalkoverWaitMs(RoundId: number): number {
  const Round = Math.max(1, RoundId || 1);
  return (WO_BASE_MINUTES + (Round - 1)) * 60 * 1000;
}

export async function CheckWalkovers(T: ITournament): Promise<void> {
  if (T.Status !== TournamentStatus.Running) return;

  const PhaseId = T.CurrentPhaseId || 1;
  const TournamentId = T.TournamentId.toString();
  const Now = new Date();

  // Matches ainda esperando oponente na fase atual.
  const WaitingMatches = await Match.find({
    tournamentid: TournamentId,
    phaseid: PhaseId,
    status: TournamentMatchStatus.WaitingForOpponent,
  }).lean();

  for (const M of WaitingMatches) {
    if (!M.users || M.users.length === 0) continue;

    // Só um time presente na match = candidato a W.O.
    const Teams = new Set(M.users.map((U: any) => U["@team-id"]).filter(Boolean));
    if (Teams.size !== 1) continue;

    const WaitMs = GetWalkoverWaitMs(M.roundid);
    const CreatedAt = (M._id as any)?.getTimestamp
      ? (M._id as any).getTimestamp()
      : new Date(M.deadline.getTime() - WaitMs);
    const ElapsedMs = Now.getTime() - CreatedAt.getTime();

    if (ElapsedMs < WaitMs) continue;

    console.log(
      `[W.O.] Match ${M.id} (round ${M.roundid}) — jogador(es) sozinho(s) há ${Math.floor(
        ElapsedMs / 60000
      )}min. Aplicando W.O.`
    );

    const UpdatedUsers = M.users.map((U: any) => ({
      ...U,
      "@match-winner": "1",
      "@match-points": "1",
      "@team-score": "1",
      "@user-score": "1",
    }));

    await Match.updateOne(
      { id: M.id },
      { $set: { status: TournamentMatchStatus.Closed, users: UpdatedUsers } }
    );

    // Marca os usuários vencedores para serem realocados no próximo GetMatches.
    const WinnerIds = Array.from(new Set(M.users.map((U: any) => U["@user-id"])));
    const WinnerDocs = await BackboneUser.find({ UserId: { $in: WinnerIds } }).lean();

    const Ops: any[] = [];
    for (const User of WinnerDocs) {
      const Data = (User.Tournaments as any).get
        ? (User.Tournaments as any).get(TournamentId)
        : User.Tournaments[TournamentId];
      if (!Data) continue;

      if (!Data.UserMatches) Data.UserMatches = [];
      const MatchCopy = {
        id: M.id,
        matchid: M.matchid,
        phaseid: M.phaseid,
        groupid: M.groupid,
        roundid: M.roundid,
        status: TournamentMatchStatus.Closed,
        users: UpdatedUsers,
        tournamentid: M.tournamentid,
        deadline: M.deadline,
      };
      if (!Data.UserMatches.some((X: any) => X.id === M.id)) Data.UserMatches.push(MatchCopy);
      Data.UserMatch = null; // será reatribuído no próximo GetMatches / CreateOrAssignMatch

      Ops.push({
        updateOne: {
          filter: { UserId: User.UserId },
          update: { $set: { [`Tournaments.${TournamentId}`]: Data } },
        },
      });
    }

    if (Ops.length > 0) await BackboneUser.bulkWrite(Ops);
  }
}