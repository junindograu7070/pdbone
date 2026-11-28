import { BackboneUser } from "../Models/BackboneUser";
import { Tournament, TournamentInput } from "../Models/Tournament";
import { TournamentMessage } from "../Models/TournamentMessage";
import { v4 as uuidv4 } from "uuid";
import { msg } from "../Modules/Logger";
import { GenerateInviteId } from "../Modules/Extensions";
import { TournamentPhaseType, Scenes, Emotes } from "../Backbone/Config";

const WEBHOOK_URI = process.env.WEBHOOK_URI;

const PRIZE_EMOJI = "<:gema:1527348069274878042>"; // troque por um emote custom de moeda/gema se quiser, ex: "<:xnd_gema:1234567890>"

function getMapFriendlyName(sceneId: string): string {
  const mapName = Object.keys(Scenes).find((key) => Scenes[key as keyof typeof Scenes] === sceneId);
  return mapName || sceneId;
}

function getEmoteFriendlyName(emoteId: number): string {
  const emoteName = Object.keys(Emotes).find((key) => Emotes[key as keyof typeof Emotes] === emoteId);
  return emoteName || `${emoteId}`;
}

/**
 * Formata a lista de prêmios como "#1: 425 | #2: 255 | ..." ordenada por posição
 */
function getPrizesText(prizes: { position: number; amount: number }[] | undefined): string | null {
  if (!prizes || prizes.length === 0) return null;

  return [...prizes]
    .sort((a, b) => a.position - b.position)
    .map((p) => `#${p.position}: ${p.amount}`)
    .join(" | ");
}

async function SendWebhook(tournament: any): Promise<void> {
  if (!WEBHOOK_URI) {
    return;
  }

  try {
// 🟣 COR ROXA FIXA
const decimalColor = 0x8A2BE2;

const isFFA = tournament.PartySize === 1 && tournament.MaxPlayersPerMatch > 2;
const modeText = isFFA
  ? Array(tournament.MaxPlayersPerMatch).fill("1").join("v")
  : `${tournament.PartySize}v${tournament.PartySize}`;

const getPhaseTypeName = (phaseType: number): string => {
  switch (phaseType) {
    case TournamentPhaseType.RoundRobin:
      return "Normal Phase (Round Robin)";
    case TournamentPhaseType.Arena:
      return "Arena";
    case TournamentPhaseType.SingleEliminationBracket:
      return "Bracket (Perdeu = Saiu)";
    default:
      return "Phase";
  }
};

    const disabledEmotes = tournament.Properties?.DisabledEmotes || [];
    const emotesText =
      disabledEmotes.length > 0
        ? disabledEmotes.map((emoteId: number) => getEmoteFriendlyName(emoteId)).join(", ")
        : "All Enabled";

    const signupTimestamp = Math.floor(new Date(tournament.SignupStart).getTime() / 1000);
    const startTimestamp = Math.floor(new Date(tournament.StartTime).getTime() / 1000);

    // Conta jogadores inscritos
    const currentInvites = tournament.CurrentInvites || 0;

    // Monta a linha de premiação (só aparece se houver prize pool ou prêmios configurados)
    const prizesText = getPrizesText(tournament.Prizes);
    let prizePoolLine = "";
    if (tournament.PrizePool) {
      prizePoolLine += `\n<:dot_xnd:1527304590880673823> Prêmios: ${PRIZE_EMOJI} **${tournament.PrizePool}**`;
    }
    if (prizesText) {
      prizePoolLine += `\n<:dot_xnd:1527304590880673823> Prêmios: *${prizesText}*`;
    }
const components = [
  {
    type: 9,
    components: [
      {
        type: 10,
        content: `# <:xandao_guys:1526991964405371020>  ${tournament.TournamentName}`,
      },
    ],
    accessory: {
      type: 11,
      media: {
        url:
          tournament.TournamentImage ||
          "https://i.imgur.com/WoG83vH.png",
      },
    }
  },

  {
    type: 10,
    content: `-# <:xnd_megafone:1126526734041366528> Um novo **TORNEIO** Foi feito na **XANDÃO GUYS!** Veja as informações do torneio abaixo!`,
  },

  {
    type: 10,
    content: `<:trofeu:1527007054789873826><:dot_xnd:1527304590880673823> Região: **${tournament.Region.toUpperCase()}**\n<:dot_xnd:1527304590880673823> Emotes: **${emotesText}**`,
  },
  {
    type: 14,
  },
  // Grupo 2: Tipo / Vagas / Inscritos
  {
    type: 10,
    content: `<:xnd_dab:1128487235231154326><:dot_xnd:1527304590880673823> Modo do Torneio: **${modeText}**\n<:dot_xnd:1527304590880673823> Vagas Disponíveis: **${tournament.MaxInvites}**\n<:dot_xnd:1527304590880673823> Jogadores Inscritos: **${currentInvites}/${tournament.MaxInvites}**`,
  },
  {
    type: 14,
  },
  // Grupo 3: Inscrição / Início / Premiação
  {
    type: 10,
    content: `<:relogio:1526993377462190292><:dot_xnd:1527304590880673823> **Inscrição abrirá ás:** <t:${signupTimestamp}:R>\n<:dot_xnd:1527304590880673823> **Torneio Começa:** <t:${startTimestamp}:R>${prizePoolLine}`,
  },
  {
    type: 14,
  },
  // Grupo 4: Fases (contagem)
  {
    type: 10,
    content: `<:xnd_dboa:1128487237957456004><:dot_xnd:1527304590880673823> Fases do Torneio: **${tournament.Phases?.length || 0}**`,
  },
  {
    type: 14,
    divider: true,
  },
];

if (tournament.Phases && tournament.Phases.length > 0) {
  tournament.Phases.forEach((phase: any, index: number) => {
    const phaseTypeName = getPhaseTypeName(Number(phase.PhaseType));
    const mapNames =
      phase.Maps && phase.Maps.length > 0
        ? phase.Maps.map((sceneId: string) => getMapFriendlyName(sceneId)).join(", ")
        : "NA";
    let phaseContent = `<:xnd_stumbleguys:1286236757162987573><:dot_xnd:1527304590880673823> Fase ${index + 1}: **${phaseTypeName}** \n`;
    if (phase.MaxTeams) {
      phaseContent += `<:dot_xnd:1527304590880673823>Times Maximos: **${phase.MaxTeams}**\n`;
    }
    phaseContent += `<:dot_xnd:1527304590880673823>Mapas: **${mapNames}**\n`;
    if (phase.RoundCount) {
      phaseContent += `<:dot_xnd:1527304590880673823>Rodadas: **${phase.RoundCount}**\n\n-# <@&1526732147380195378>\n`;
    }
    if (phase.GroupCount && phase.GroupCount > 1) {
      phaseContent += `<:dot_xnd:1527304590880673823>Passing Teams: **${phase.GroupCount}**\n`;
    }
    components.push({
      type: 10,
      content: phaseContent,
    });
    if (index < tournament.Phases.length - 1) {
      components.push({
        type: 14,
      });
    }
  });
}

    // 🔧 FIX: o payload que estava faltando (por isso o build quebrava)
    const payload = {
      type: 0,
      flags: 32768,
      components: [
        {
          type: 17,
          components: components,
          accent_color: decimalColor,
        },
      ],
    };

    const webhookUrl =
      WEBHOOK_URI.replace("/api/webhooks/", "/api/v10/webhooks/") +
      "?wait=true&with_components=true";

    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Webhook failed: ${response.status} - ${errorText}`);
    }

    // Salva o messageId para poder editar depois
    const responseData = await response.json();
    if (responseData.id) {
      const webhookMatch = WEBHOOK_URI.match(/webhooks\/(\d+)\/([^/]+)/);
      if (webhookMatch) {
        const [, webhookId, webhookToken] = webhookMatch;
        
        await TournamentMessage.create({
          tournamentId: tournament.TournamentId,
          messageId: responseData.id,
          channelId: responseData.channel_id,
          webhookUrl: WEBHOOK_URI,
          webhookId: webhookId,
          webhookToken: webhookToken,
          lastUpdated: new Date(),
        });

        console.log(`Tournament message saved: ${responseData.id} for tournament ${tournament.TournamentId}`);
      }
    }
  } catch (err) {
    throw err;
  }
}

export async function CreateTournament(tournamentData: TournamentInput) {
  let signupStart = tournamentData.SignupStart ?? new Date(tournamentData.StartTime.getTime() - 60 * 60 * 1000);

  const tournament = new Tournament({
    ...tournamentData,
    SignupStart: signupStart,
  });

  const saved = await tournament.save();

  SendWebhook(saved).catch((err) => {
    console.error("Webhook failed:", err);
  });

  return saved;
}

async function GenerateUserId(): Promise<string> {
  const UsersCollection = BackboneUser.collection;

  let unique = false;
  let userId = "";

  while (!unique) {
    userId = Math.floor(10000 + Math.random() * 90000).toString();
    const exists = await UsersCollection.findOne({ UserId: userId });
    if (!exists) unique = true;
  }

  return userId;
}

export async function CreateSignedUpUser(Times: number, TournamentId: string) {
  const users = [];
  const DBTour = await Tournament.findOne({ TournamentId });

  if (!DBTour) {
    msg("Please provide a valid tournamentid :)");
    return;
  }

  const partySize = DBTour.PartySize;

  for (let i = 0; i < Times / partySize; i++) {
    const partyCode = uuidv4();
    const partyMembers = [];
    const AcceptedAt = new Date();

    for (let j = 0; j < partySize; j++) {
      const UserId = await GenerateUserId();
      const Username = `TournamentSDK #${Math.random().toString(36).substring(2, 8)}`;
      const IsPartyLeader = j === 0;

      partyMembers.push({
        UserId,
        Username,
        Status: 1,
        IsPartyLeader,
      });
    }

    for (const member of partyMembers) {
      const user = new BackboneUser({
        Username: member.Username,
        UserId: member.UserId,
        Tournaments: {
          [TournamentId]: {
            SignedUp: true,
            InviteId: GenerateInviteId(),
            Status: 1,
            AcceptedAt,
            PartyCode: partyCode,
            KnockedOut: false,
            PartyMembers: partyMembers,
            UserMatch: null,
            UserMatches: [],
            UserPosition: [],
            FinalPlace: 0,
          },
        },
      });

      users.push(user.save());
    }
  }

  return await Promise.all(users);
}


/**
 * Atualiza a embed do torneio com o número atualizado de jogadores inscritos
 */
export async function UpdateTournamentEmbed(tournamentId: string): Promise<void> {
  try {
    // Busca a mensagem salva
    const savedMessage = await TournamentMessage.findOne({ tournamentId });
    if (!savedMessage) {
      console.log(`No saved message found for tournament ${tournamentId}`);
      return;
    }

    // Busca o torneio atualizado
    const tournament = await Tournament.findOne({ TournamentId: tournamentId });
    if (!tournament) {
      console.error(`Tournament ${tournamentId} not found`);
      return;
    }

    // Recria a embed com os dados atualizados
    const decimalColor = 0x8A2BE2;
    
    const isFFA = tournament.PartySize === 1 && tournament.MaxPlayersPerMatch > 2;
    const modeText = isFFA
      ? Array(tournament.MaxPlayersPerMatch).fill("1").join("v")
      : `${tournament.PartySize}v${tournament.PartySize}`;

    const getPhaseTypeName = (phaseType: number): string => {
      switch (phaseType) {
        case TournamentPhaseType.RoundRobin:
          return "Normal Phase (Round Robin)";
        case TournamentPhaseType.Arena:
          return "Arena";
        case TournamentPhaseType.SingleEliminationBracket:
          return "Bracket (Single Elimination)";
        default:
          return "Phase";
      }
    };

    const disabledEmotes = tournament.Properties?.DisabledEmotes || [];
    const emotesText =
      disabledEmotes.length > 0
        ? disabledEmotes.map((emoteId: number) => getEmoteFriendlyName(emoteId)).join(", ")
        : "All Enabled";

    const signupTimestamp = Math.floor(new Date(tournament.SignupStart).getTime() / 1000);
    const startTimestamp = Math.floor(new Date(tournament.StartTime).getTime() / 1000);
    const currentInvites = tournament.CurrentInvites || 0;

    // Monta a linha de premiação (só aparece se houver prize pool ou prêmios configurados)
    const prizesText = getPrizesText(tournament.Prizes);
    let prizePoolLine = "";
    if (tournament.PrizePool) {
      prizePoolLine += `\n<:d_dot43:1502302344971550842> Prize Pool: ${PRIZE_EMOJI} **${tournament.PrizePool}**`;
    }
    if (prizesText) {
      prizePoolLine += `\n<:d_dot43:1502302344971550842> Prêmios: *${prizesText}*`;
    }

    const components = [
      {
        type: 9,
        components: [
          {
            type: 10,
            content: `<@&1494045653070909660>\n\n- Um novo **Torneio** foi criado na **XANDÃO GUYS!**`,
          },
        ],
        accessory: {
          type: 11,
          media: {
            url:
              tournament.TournamentImage ||
              "https://media.discordapp.net/attachments/1462880675320434780/1464744114850631793/f468e024b96045fdb7d2ba3ae3566a1b.png?ex=697694c2&is=69754342&hm=d1a24ed6074e190efbbf836a26d31e54759ce9ed67d1685017d705e0dd62527e&=&format=webp&quality=lossless&width=440&height=440",
          },
        }
      },
      {
        type: 14,
      },
      {
        type: 10,
        content: `<:d_dot43:1502302344971550842> Nome do Torneio: **${
          tournament.TournamentName
        }** \n <:d_dot43:1502302344971550842> Região: **${tournament.Region.toUpperCase()}**\n <:d_dot43:1502302344971550842> Emotes: **${emotesText}**\n <:d_dot43:1502302344971550842> Modo do Torneio: **${modeText}**\n <:d_dot43:1502302344971550842> Máximo de Jogadores: **${
          tournament.MaxInvites
        }**\n <:d_dot43:1502302344971550842> Jogadores Inscritos: **${currentInvites}/${tournament.MaxInvites}**\n <:d_dot43:1502302344971550842> Fases do Torneio: **${
          tournament.Phases?.length || 0
        }**\n<:d_dot43:1502302344971550842> Inscrição abrirá ás: <t:${signupTimestamp}:R>\n<:d_dot43:1502302344971550842> Torneio Começa: <t:${startTimestamp}:R>${prizePoolLine}\n\n`,
      },
      {
        type: 14,
        divider: true,
      },
    ];

    // Adiciona as fases
    if (tournament.Phases && tournament.Phases.length > 0) {
      tournament.Phases.forEach((phase: any, index: number) => {
        const phaseTypeName = getPhaseTypeName(Number(phase.PhaseType));
        const mapNames =
          phase.Maps && phase.Maps.length > 0
            ? phase.Maps.map((sceneId: string) => getMapFriendlyName(sceneId)).join(", ")
            : "NA";

        let phaseContent = ` - Fases ${index + 1}: **${phaseTypeName}** \n`;

        if (phase.MaxTeams) {
          phaseContent += `Times Maximos: **${phase.MaxTeams}**\n`;
        }

        phaseContent += ` Mapas: **${mapNames}**\n`;

        if (phase.RoundCount) {
          phaseContent += ` Rodadas: **${phase.RoundCount}**\n`;
        }

        if (phase.GroupCount && phase.GroupCount > 1) {
          phaseContent += ` Passing Teams: **${phase.GroupCount}**\n`;
        }

        components.push({
          type: 10,
          content: phaseContent,
        });

        if (index < tournament.Phases.length - 1) {
          components.push({
            type: 14,
          });
        }
      });
    }

    const payload = {
      type: 0,
      flags: 32768,
      components: [
        {
          type: 17,
          components: components,
          accent_color: decimalColor,
        },
      ],
    };

    // Edita a mensagem
    const editUrl = `https://discord.com/api/v10/webhooks/${savedMessage.webhookId}/${savedMessage.webhookToken}/messages/${savedMessage.messageId}`;
    
    const response = await fetch(editUrl, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Failed to update tournament embed: ${response.status} - ${errorText}`);
      return;
    }

    // Atualiza o timestamp
    savedMessage.lastUpdated = new Date();
    await savedMessage.save();

    console.log(`Tournament embed updated for ${tournamentId} - Players: ${currentInvites}/${tournament.MaxInvites}`);
  } catch (err) {
    console.error(`Error updating tournament embed for ${tournamentId}:`, err);
  }
}