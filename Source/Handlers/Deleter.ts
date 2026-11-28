import { Tournament } from "../Models/Tournament";
import { Match } from "../Models/Matches";
import { BackboneUser } from "../Models/BackboneUser";
import { TournamentStatus } from "../Backbone/Config";

// ── TournamentCleaner ─────────────────────────────────────────────────────────
// Antes, este cleaner só apagava torneios "Finished" 45 min após o deadline da
// última match. Isso deixava de fora dois casos que estavam causando torneios
// presos na backbone/database para sempre:
//   1. Torneios que ficaram travados em "Running" (nunca fecharam a última fase
//      por algum erro) — nunca chegavam a "Finished", então nunca eram limpos.
//   2. Torneios "Canceled"/"NotStarted" antigos (criados e nunca iniciados, ou
//      cancelados manualmente) que ficavam acumulando no banco pra sempre.
// Agora o cleaner cobre os três casos e roda com mais frequência (15 min).
// ─────────────────────────────────────────────────────────────────────────────

export class TournamentCleaner {
  private static IsRunning = false;

  private static async Clean(): Promise<void> {
    const Now = new Date();
    const FortyFiveMinsAgo = new Date(Now.getTime() - 45 * 60 * 1000);
    const TwelveHoursAgo = new Date(Now.getTime() - 12 * 60 * 60 * 1000);
    const FortyEightHoursAgo = new Date(Now.getTime() - 48 * 60 * 60 * 1000);

    // ── 1. Torneios Finished: limpar 45 min depois do deadline da última match ──
    const Finished = await Tournament.find({ Status: TournamentStatus.Finished }).lean();
    for (const Tour of Finished) {
      try {
        const TournamentId = Tour.TournamentId.toString();
        const LastPhaseId = Tour.Phases.length;

        const LastMatch = await Match.findOne({
          tournamentid: TournamentId,
          phaseid: LastPhaseId,
        })
          .sort({ roundid: -1 })
          .select("deadline status")
          .lean();

        if (!LastMatch || (new Date(LastMatch.deadline) < FortyFiveMinsAgo && LastMatch.status === 8)) {
          await PurgeTournament(TournamentId);
        }
      } catch (err) {
        console.error(`[Cleaner] erro (finished) em ${Tour.TournamentId}:`, err);
      }
    }

    // ── 2. Torneios "Running" travados há mais de 12h sem nenhuma match ativa ──
    const StuckRunning = await Tournament.find({
      Status: TournamentStatus.Running,
      CurrentPhaseStarted: { $lt: TwelveHoursAgo },
    }).lean();

    for (const Tour of StuckRunning) {
      try {
        const TournamentId = Tour.TournamentId.toString();

        const ActiveMatch = await Match.findOne({
          tournamentid: TournamentId,
          status: { $ne: 8 }, // 8 = Closed
        })
          .select("_id")
          .lean();

        if (!ActiveMatch) {
          console.warn(`[Cleaner] Torneio preso detectado: ${TournamentId} — cancelando e limpando.`);
          await Tournament.updateOne({ TournamentId }, { $set: { Status: TournamentStatus.Canceled } });
          await PurgeTournament(TournamentId);
        }
      } catch (err) {
        console.error(`[Cleaner] erro (running preso) em ${Tour.TournamentId}:`, err);
      }
    }

    // ── 3. Torneios Canceled/NotStarted com mais de 48h — limpar lixo do banco ──
    const OldStale = await Tournament.find({
      Status: { $in: [TournamentStatus.Canceled, TournamentStatus.NotStarted] },
      StartTime: { $lt: FortyEightHoursAgo },
    }).lean();

    for (const Tour of OldStale) {
      try {
        await PurgeTournament(Tour.TournamentId.toString());
      } catch (err) {
        console.error(`[Cleaner] erro (antigo/parado) em ${Tour.TournamentId}:`, err);
      }
    }
  }

  public static async Start(): Promise<void> {
    if (this.IsRunning) return;
    this.IsRunning = true;

    while (this.IsRunning) {
      try {
        await this.Clean();
      } catch (err) {
        console.error("[Cleaner] erro geral:", err);
      }

      // Roda a cada 15 min (era 45) para não deixar torneios presos por horas.
      await new Promise((r) => setTimeout(r, 15 * 60 * 1000));
    }
  }

  public static Stop(): void {
    this.IsRunning = false;
  }
}

async function PurgeTournament(TournamentId: string): Promise<void> {
  await Match.deleteMany({ tournamentid: TournamentId });
  await BackboneUser.updateMany(
    { [`Tournaments.${TournamentId}`]: { $exists: true } },
    { $unset: { [`Tournaments.${TournamentId}`]: "" } }
  );
  await Tournament.deleteOne({ TournamentId });
}