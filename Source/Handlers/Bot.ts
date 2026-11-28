import {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} from "discord.js";
import { CreateTournament, UpdateTournamentEmbed } from "./Database";
import { Emotes, Scenes, Regions } from "../Backbone/Config";
import { GeneratePrizepoolId } from "../Modules/Extensions";
import { Tournament } from "../Models/Tournament";
import { TournamentTemplate } from "../Models/TournamentTemplate";
import { BackboneUser } from "../Models/BackboneUser";
import { Match } from "../Models/Matches";
import { Qualify } from "../Backbone/Logic/GetMatches";
import { TournamentMatchStatus } from "../Backbone/Config";
import { msg } from "../Modules/Logger";
import { SendHallOfFameToDiscord, SendLeaderboardToDiscord } from "../Modules/Discord";

export const Bot = new Client({ intents: [GatewayIntentBits.Guilds] });
const Rest = new REST({ version: "10" }).setToken(process.env.BOT_TOKEN ?? "");

/**
 * Responde a uma interação de forma segura, mesmo que o deferReply/reply original
 * tenha falhado (ex: interação expirada / "Unknown interaction" - erro 10062).
 * Sem isso, chamar editReply() numa interação que nunca foi respondida derruba
 * o processo inteiro (unhandled 'error' event), como aconteceu no /create.
 */
async function SafeErrorReply(interaction: any, content: string): Promise<void> {
  try {
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply({ content });
    } else {
      await interaction.reply({ content, ephemeral: true });
    }
  } catch (err) {
    console.error("Failed to send error reply to interaction:", err);
  }
}


const mapChoices = [
 
  { name: "Disco Drop ", value: "Disco Drop" },
  { name: "Block Dash", value: "Block Dash" },
  { name: "Block Dash Legendary", value: "Block Dash Legendary" },
  { name: "Laser Dash", value: "Laser Dash" },
  { name: "Laser Tracer", value: "Laser Tracer" },
  { name: "Honey Drop", value: "Honey Drop" },
  { name: "Bombardment", value: "Bombardment" },
  { name: "Lava Land", value: "Lava Land" },
  { name: "Bot Bash", value: "Bot Bash" },
  { name: "Rush Hour", value: "Rush Hour" },
  { name: "The Other Side", value: "The Other Side" },
  { name: "Acid Pool", value: "Acid Pool" },
  { name: "Space Drop", value: "Space Drop" },
  { name: "Pinball", value: "Pinball" },
  { name: "Farm Scramble", value: "Farm Scramble" },
  { name: "Space Station", value: "Space Station" },
  { name: "Medieval Mayhem", value: "Medieval Mayhem" },
  { name: "Submarine Rush", value: "Submarine Rush" }
];
const regionChoices = Object.keys(Regions).map((name) => ({
  name,
  value: Regions[name as keyof typeof Regions],
}));

const ALLOWED_ROLE_IDS = [
  "1491543066602115092",
];

function hasPermission(interaction: any): boolean {
  if (!interaction.guild || interaction.member?.permissions?.has("Administrator")) {
    return true;
  }

  const memberRoles = interaction.member?.roles?.cache;
  if (!memberRoles) return false;

  return ALLOWED_ROLE_IDS.some(roleId => memberRoles.has(roleId));
}

const Commands = [
  new SlashCommandBuilder()
    .setName("create")
    .setDescription("make tournament")
    .addStringOption((opt) => opt.setName("name").setDescription("tournament name").setRequired(true))
    .addIntegerOption((opt) => opt.setName("players").setDescription("max players").setRequired(true))
    .addIntegerOption((opt) => opt.setName("start").setDescription("starts in minutes").setRequired(true))
    .addStringOption((opt) =>
      opt
        .setName("region")
        .setDescription("region")
        .setRequired(true)
        .addChoices(...regionChoices)
    )
    .addStringOption((opt) =>
      opt
        .setName("type")
        .setDescription("phase type")
        .setRequired(true)
        .addChoices(
          { name: "roundrobin", value: "roundrobin" },
          { name: "bracket", value: "bracket" },
          { name: "arena", value: "arena" }
        )
    )
    .addIntegerOption((opt) => opt.setName("rounds").setDescription("rounds (1-9)").setMinValue(1).setMaxValue(9).setRequired(true))
    .addIntegerOption((opt) =>
      opt
        .setName("party")
        .setDescription("team size — 1=1v1, 2=2v2, ... 32=32v32 (default 2)")
        .setMinValue(1)
        .setMaxValue(32)
        .setRequired(false)
    )
    .addIntegerOption((opt) => opt.setName("fee").setDescription("entry fee").setRequired(false))
    .addIntegerOption((opt) => opt.setName("prizepool").setDescription("total prize pool").setRequired(false))
    .addStringOption((opt) =>
      opt
        .setName("prizes")
        .setDescription("prizes by position, ex: 1:425,2:255,4:166,8:133")
        .setRequired(false)
    )
    .addIntegerOption((opt) => opt.setName("maxteams").setDescription("max teams per phase").setRequired(false))
    .addStringOption((opt) =>  opt.setName("maps").setDescription("maps separated by commas").setRequired(false).addChoices(...mapChoices)
)
    .addStringOption((opt) =>
      opt
        .setName("phases")
        .setDescription("additional phases: type,rounds,maxteams,maps|type,rounds...")
        .setRequired(false)
    )
    .addStringOption((opt) =>
      opt
        .setName("emotepreset")
        .setDescription("disabled emote preset")
        .setRequired(false)
        .addChoices(
          { name: "Special Emotes", value: "-1" },
          { name: "Punch Only", value: "-2" },
          { name: "Only Punch & Kick", value: "-3" },
          { name: "Banana Only", value: "-4" },
          { name: "Hug Only", value: "-5" }
        )
    )
    .addStringOption((opt) =>
      opt.setName("disabledemotes").setDescription("disabled emotes (comma separated names or IDs)").setRequired(false)
    )
    .addStringOption((opt) => opt.setName("image").setDescription("image url").setRequired(false))
    .addStringOption((opt) => opt.setName("color").setDescription("color hex").setRequired(false))
    .addBooleanOption((opt) => opt.setName("invite").setDescription("invite only").setRequired(false))
    .toJSON(),

  new SlashCommandBuilder()
    .setName("list")
    .setDescription("show tournaments")
    .addStringOption((opt) =>
      opt
        .setName("region")
        .setDescription("region filter")
        .setRequired(false)
        .addChoices(...regionChoices)
    )
    .addIntegerOption((opt) =>
      opt
        .setName("status")
        .setDescription("status filter")
        .setRequired(false)
        .addChoices(
          { name: "not started", value: 0 },
          { name: "open", value: 1 },
          { name: "closed", value: 2 },
          { name: "finished", value: 3 },
          { name: "canceled", value: 4 },
          { name: "running", value: 5 }
        )
    )
    .toJSON(),

  new SlashCommandBuilder()
    .setName("delete")
    .setDescription("delete tournament")
    .addStringOption((opt) => opt.setName("id").setDescription("id").setRequired(true))
    .toJSON(),

  new SlashCommandBuilder()
    .setName("edit")
    .setDescription("edit tournament")
    .addStringOption((opt) => opt.setName("id").setDescription("id").setRequired(true))
    .addStringOption((opt) => opt.setName("name").setDescription("name").setRequired(false))
    .addIntegerOption((opt) => opt.setName("max").setDescription("max players").setRequired(false))
    .addIntegerOption((opt) => opt.setName("fee").setDescription("entry fee").setRequired(false))
    .addIntegerOption((opt) => opt.setName("prizepool").setDescription("total prize pool").setRequired(false))
    .addStringOption((opt) =>
      opt
        .setName("prizes")
        .setDescription("prizes by position, ex: 1:425,2:255,4:166,8:133")
        .setRequired(false)
    )
    .addStringOption((opt) =>
      opt
        .setName("emotepreset")
        .setDescription("disabled emote preset")
        .setRequired(false)
        .addChoices(
          { name: "Disable Special Emotes", value: "-1" },
          { name: "Punch Only", value: "-2" },
          { name: "Only Punch & Kick", value: "-3" },
          { name: "Banana Only", value: "-4" },
          { name: "Hug Only", value: "-5" }
        )
    )
    .addStringOption((opt) =>
      opt
        .setName("disabledemotes")
        .setDescription("disabled emotes (comma separated names) eg. (Punch, Kick)")
        .setRequired(false)
    )
    .toJSON(),

  // NOVO COMANDO /wo
  new SlashCommandBuilder()
    .setName("wo")
    .setDescription("dar WO (walkover) para um jogador no torneio")
    .addStringOption((opt) =>
      opt.setName("tournamentid").setDescription("ID do torneio").setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName("playerid").setDescription("ID do jogador que vai receber o WO (vitória)").setRequired(true)
    )
    .toJSON(),

  // NOVO COMANDO /template (save / list / delete)
  new SlashCommandBuilder()
    .setName("template")
    .setDescription("gerenciar templates de torneio reutilizáveis")
    .addSubcommand((sub) =>
      sub
        .setName("save")
        .setDescription("salvar a configuração atual como um template")
        .addStringOption((opt) =>
          opt.setName("templatename").setDescription("nome do template (usado no /quickcreate)").setRequired(true)
        )
        .addStringOption((opt) => opt.setName("name").setDescription("tournament name").setRequired(true))
        .addIntegerOption((opt) => opt.setName("players").setDescription("max players").setRequired(true))
        .addStringOption((opt) =>
          opt
            .setName("region")
            .setDescription("region")
            .setRequired(true)
            .addChoices(...regionChoices)
        )
        .addStringOption((opt) =>
          opt
            .setName("type")
            .setDescription("phase type")
            .setRequired(true)
            .addChoices(
              { name: "roundrobin", value: "roundrobin" },
              { name: "bracket", value: "bracket" },
              { name: "arena", value: "arena" }
            )
        )
        .addIntegerOption((opt) => opt.setName("rounds").setDescription("rounds (1-9)").setMinValue(1).setMaxValue(9).setRequired(true))
        .addIntegerOption((opt) =>
          opt
            .setName("party")
            .setDescription("team size — 1=1v1, 2=2v2, ... 32=32v32 (default 2)")
            .setMinValue(1)
            .setMaxValue(32)
            .setRequired(false)
        )
        .addIntegerOption((opt) => opt.setName("fee").setDescription("entry fee").setRequired(false))
        .addIntegerOption((opt) => opt.setName("prizepool").setDescription("total prize pool").setRequired(false))
        .addStringOption((opt) =>
          opt.setName("prizes").setDescription("prizes by position, ex: 1:425,2:255,4:166,8:133").setRequired(false)
        )
        .addIntegerOption((opt) => opt.setName("maxteams").setDescription("max teams per phase").setRequired(false))
        .addStringOption((opt) =>
          opt.setName("maps").setDescription("maps separated by commas").setRequired(false).addChoices(...mapChoices)
        )
        .addStringOption((opt) =>
          opt
            .setName("phases")
            .setDescription("additional phases: type,rounds,maxteams,maps|type,rounds...")
            .setRequired(false)
        )
        .addStringOption((opt) =>
          opt
            .setName("emotepreset")
            .setDescription("disabled emote preset")
            .setRequired(false)
            .addChoices(
              { name: "Special Emotes", value: "-1" },
              { name: "Punch Only", value: "-2" },
              { name: "Only Punch & Kick", value: "-3" },
              { name: "Banana Only", value: "-4" },
              { name: "Hug Only", value: "-5" }
            )
        )
        .addStringOption((opt) =>
          opt.setName("disabledemotes").setDescription("disabled emotes (comma separated names or IDs)").setRequired(false)
        )
        .addStringOption((opt) => opt.setName("image").setDescription("image url").setRequired(false))
        .addStringOption((opt) => opt.setName("color").setDescription("color hex").setRequired(false))
        .addBooleanOption((opt) => opt.setName("invite").setDescription("invite only").setRequired(false))
    )
    .addSubcommand((sub) => sub.setName("list").setDescription("listar templates salvos neste servidor"))
    .addSubcommand((sub) =>
      sub
        .setName("delete")
        .setDescription("apagar um template salvo")
        .addStringOption((opt) => opt.setName("templatename").setDescription("nome do template").setRequired(true))
    )
    .toJSON(),

  // NOVO COMANDO /quickcreate
  new SlashCommandBuilder()
    .setName("quickcreate")
    .setDescription("criar um torneio rapidamente a partir de um template salvo")
    .addStringOption((opt) =>
      opt.setName("templatename").setDescription("nome do template salvo").setRequired(true)
    )
    .addIntegerOption((opt) => opt.setName("start").setDescription("starts in minutes").setRequired(true))
    .addStringOption((opt) => opt.setName("name").setDescription("sobrescrever o nome do torneio").setRequired(false))
    .addIntegerOption((opt) => opt.setName("players").setDescription("sobrescrever max players").setRequired(false))
    .addIntegerOption((opt) => opt.setName("fee").setDescription("sobrescrever entry fee").setRequired(false))
    .toJSON(),

  // NOVO COMANDO /invite
  new SlashCommandBuilder()
    .setName("invite")
    .setDescription("convidar jogador(es) para um torneio invite-only")
    .addStringOption((opt) =>
      opt.setName("tournamentid").setDescription("ID do torneio").setRequired(true)
    )
    .addStringOption((opt) =>
      opt
        .setName("users_id")
        .setDescription("ID(s) dos jogadores separados por vírgula, ex: 1,2,3,4,5,6")
        .setRequired(true)
    )
    .toJSON(),

  // NOVO COMANDO /halloffame
  new SlashCommandBuilder()
    .setName("halloffame")
    .setDescription("envia o Hall da Fama de um torneio para o Discord")
    .addStringOption((opt) =>
      opt.setName("tournamentid").setDescription("ID do torneio").setRequired(true)
    )
    .toJSON(),

  // NOVO COMANDO /leaderboard
  new SlashCommandBuilder()
    .setName("leaderboard")
    .setDescription("envia o ranking global de campeões para o Discord")
    .addIntegerOption((opt) =>
      opt.setName("limit").setDescription("quantidade de jogadores (padrão: 10)").setRequired(false)
    )
    .toJSON(),
];

function parseEmotes(emotesInput: string): number[] {
  return emotesInput
    .split(",")
    .map((e) => {
      const trimmed = e.trim();
      const emoteId = Emotes[trimmed as keyof typeof Emotes];
      if (emoteId !== undefined) {
        return emoteId;
      }
      const parsed = parseInt(trimmed);
      return isNaN(parsed) ? null : parsed;
    })
    .filter((id): id is number => id !== null);
}

function getEmoteNames(emoteIds: number[]): string {
  return emoteIds
    .map((id) => {
      const name = Object.keys(Emotes).find((key) => Emotes[key as keyof typeof Emotes] === id);
      return name || `ID:${id}`;
    })
    .join(", ");
}

/**
 * Parses "1:425,2:255,4:166" into [{position:1,amount:425}, {position:2,amount:255}, ...]
 */
function parsePrizes(input: string): { position: number; amount: number }[] {
  return input
    .split(",")
    .map((entry) => {
      const [pos, amt] = entry.split(":").map((v) => v.trim());
      const position = parseInt(pos);
      const amount = parseInt(amt);
      if (isNaN(position) || isNaN(amount)) return null;
      return { position, amount };
    })
    .filter((p): p is { position: number; amount: number } => p !== null);
}

async function setup() {
  try {
    const clientId = process.env.CLIENT_ID as string;
    const guildId = process.env.GUILD_ID as string;

    await Rest.put(Routes.applicationGuildCommands(clientId, guildId), {
      body: Commands,
    });
    msg("commands ready");
  } catch (e) {
    console.error("setup failed:", e);
  }
}

Bot.once("clientReady", async () => {
  msg(`logged in as ${Bot.user?.tag}`);
  await setup();
});

/**
 * Monta o array de Phases a partir das opções de tipo/rounds/maxteams/maps + fases extras.
 * Reaproveitado por /create, /template save e /quickcreate.
 */
function BuildPhases(
  typeStr: string,
  rounds: number,
  maxTeams: number,
  mapsInput: string,
  phasesInput: string | null
) {
  const phaseType = typeStr === "arena" ? 1 : typeStr === "bracket" ? 2 : 3;

  const maps = mapsInput
    .split(",")
    .map((m) => {
      const trimmed = m.trim();
      return Scenes[trimmed as keyof typeof Scenes] || trimmed;
    })
    .filter(Boolean);

  const phases = [
    {
      PhaseType: phaseType,
      IsPhase: phaseType === 3,
      RoundCount: rounds,
      MaxTeams: maxTeams,
      GroupCount: 1,
      Maps: maps,
    },
  ];

  if (phasesInput) {
    const phasesList = phasesInput.split("|");
    for (const phaseStr of phasesList) {
      const [type, rds, mt, mps] = phaseStr.split(",");
      if (!type || !rds) continue;

      const pType = type.trim() === "arena" ? 1 : type.trim() === "bracket" ? 2 : 3;
      const pRounds = parseInt(rds.trim());
      const pMaxTeams = mt ? parseInt(mt.trim()) : 200;
      const pMaps = mps
        ? mps
            .split(";")
            .map((m) => {
              const t = m.trim();
              return Scenes[t as keyof typeof Scenes] || t;
            })
            .filter(Boolean)
        : maps;

      phases.push({
        PhaseType: pType,
        IsPhase: pType === 3,
        RoundCount: pRounds,
        MaxTeams: pMaxTeams,
        GroupCount: 1,
        Maps: pMaps,
      });
    }
  }

  return phases;
}

Bot.on("interactionCreate", async (interaction) => {
  if (interaction.isChatInputCommand()) {
    const cmd = interaction.commandName;

    if (cmd === "create") {
      if (!hasPermission(interaction)) {
        await interaction.reply({
          content: "❌ You don't have permission to create Classic Tournaments",
          ephemeral: true
        });
        return;
      }

      try {
        await interaction.deferReply();

        const name = interaction.options.getString("name", true);
        const max = interaction.options.getInteger("players", true);
        const start = interaction.options.getInteger("start", true);
        const region = interaction.options.getString("region", true);
        const typeStr = interaction.options.getString("type", true);
        const rounds = interaction.options.getInteger("rounds", true);
        const party = interaction.options.getInteger("party") || 2;
        const fee = interaction.options.getInteger("fee") || 0;
        const prizePool = interaction.options.getInteger("prizepool") || 0;
        const prizesInput = interaction.options.getString("prizes");
        const prizes = prizesInput ? parsePrizes(prizesInput) : [];
        const maxTeams = interaction.options.getInteger("maxteams") || 200;
        const mapsInput = interaction.options.getString("maps") || "Block Dash";
        const phasesInput = interaction.options.getString("phases");
        const emotePreset = interaction.options.getString("emotepreset");
        const disabledEmotesInput = interaction.options.getString("disabledemotes");
        const img = interaction.options.getString("image") || "https://i.imgur.com/0ZQZ0ZQ.png";
        const color = interaction.options.getString("color") || "#daef20";
        const inviteOnly = interaction.options.getBoolean("invite") || false;

        const phases = BuildPhases(typeStr, rounds, maxTeams, mapsInput, phasesInput);

        let disabledEmotes: number[] = [];
        if (emotePreset) {
          disabledEmotes = [parseInt(emotePreset)];
        } else if (disabledEmotesInput) {
          disabledEmotes = parseEmotes(disabledEmotesInput);
        }

        const id = Date.now().toString();
        const startTime = new Date(Date.now() + start * 60000);

        await CreateTournament({
          CurrentInvites: 0,
          MaxInvites: max,
          TournamentId: id,
          TournamentName: name,
          TournamentImage: img,
          TournamentColor: color,
          StartTime: startTime,
          SignupStart: new Date(),
          EntryFee: fee,
          PrizepoolId: GeneratePrizepoolId().toString(),
          PrizePool: prizePool,
          Prizes: prizes,
          PartySize: party,
          Status: 1,
          TournamentType: 1,
          Phases: phases,
          Region: region,
          RoundCount: rounds,
          CurrentPhaseId: 0,
          MinPlayersPerMatch: 2,
          MaxPlayersPerMatch: 2,
          Properties: {
            IsInvitationOnly: inviteOnly,
            InvitedIds: [],
            DisabledEmotes: disabledEmotes,
            AdminIds: [],
            StreamURL: "",
          },
        });

        const e = new EmbedBuilder()
          .setTitle("created")
          .setColor(color as any)
          .setDescription(`**${name}**`)
          .addFields(
            { name: "id", value: `\`${id}\``, inline: false },
            { name: "max", value: max.toString(), inline: true },
            { name: "party", value: party.toString(), inline: true },
            { name: "region", value: region.toUpperCase(), inline: true },
            { name: "type", value: typeStr, inline: true },
            { name: "rounds", value: rounds.toString(), inline: true },
            { name: "fee", value: fee.toString(), inline: true },
            { name: "phases", value: phases.length.toString(), inline: true },
            { name: "starts", value: `<t:${Math.floor(startTime.getTime() / 1000)}:R>`, inline: false }
          )
          .setTimestamp();

        if (disabledEmotes.length > 0) {
          e.addFields({
            name: "disabled emotes",
            value: getEmoteNames(disabledEmotes),
            inline: false,
          });
        }

        if (prizePool > 0 || prizes.length > 0) {
          e.addFields({
            name: "prizes",
            value: `pool: ${prizePool}${
              prizes.length > 0
                ? "\n" + [...prizes].sort((a, b) => a.position - b.position).map((p) => `#${p.position}: ${p.amount}`).join(" | ")
                : ""
            }`,
            inline: false,
          });
        }

        if (img) e.setThumbnail(img);

        await interaction.editReply({ embeds: [e] });
      } catch (err) {
        console.error("create error:", err);
        await SafeErrorReply(interaction, `failed: ${err}`);
      }
    }

    if (cmd === "list") {
      if (!hasPermission(interaction)) {
        await interaction.reply({
          content: "❌ You don't have permission to use this command",
          ephemeral: true
        });
        return;
      }

      try {
        const rf = interaction.options.getString("region");
        const sf = interaction.options.getInteger("status");

        const q: any = {};
        if (rf) q.Region = rf;
        if (sf !== null) q.Status = sf;

        const tours = await Tournament.find(q).limit(10).sort({ StartTime: 1 });

        if (!tours.length) {
          await interaction.reply({ content: "no tournaments", ephemeral: true });
          return;
        }

        const e = new EmbedBuilder()
          .setTitle("tournaments")
          .setDescription(`showing ${tours.length}`)
          .setColor("#5865f2")
          .setTimestamp();

        for (const t of tours) {
          const ts = Math.floor(new Date(t.StartTime).getTime() / 1000);
          const st = t.Status === 1 ? "open" : t.Status === 2 ? "closed" : t.Status === 5 ? "running" : "done";

          const disabledEmotesText =
            t.Properties?.DisabledEmotes?.length > 0
              ? `\ndisabled emotes: ${getEmoteNames(t.Properties.DisabledEmotes)}`
              : "";

          e.addFields({
            name: `${t.TournamentName} [${st}]`,
            value: `id: \`${t.TournamentId}\`\nplayers: ${t.CurrentInvites}/${t.MaxInvites}\nregion: ${t.Region} | fee: ${t.EntryFee}\nstarts: <t:${ts}:R>${disabledEmotesText}`,
            inline: false,
          });
        }

        await interaction.reply({ embeds: [e] });
      } catch (err) {
        console.error("list error:", err);
        await SafeErrorReply(interaction, "failed");
      }
    }

    if (cmd === "delete") {
      if (!hasPermission(interaction)) {
        await interaction.reply({
          content: "❌ You don't have permission to use this command",
          ephemeral: true
        });
        return;
      }

      try {
        const id = interaction.options.getString("id", true);
        const res = await Tournament.deleteOne({ TournamentId: id });

        if (res.deletedCount === 0) {
          await interaction.reply({ content: "not found", ephemeral: true });
          return;
        }

        const e = new EmbedBuilder()
          .setTitle("deleted")
          .setDescription(`deleted \`${id}\``)
          .setColor("#ff4444")
          .setTimestamp();

        await interaction.reply({ embeds: [e] });
      } catch (err) {
        console.error("delete error:", err);
        await SafeErrorReply(interaction, "failed");
      }
    }

    if (cmd === "edit") {
      if (!hasPermission(interaction)) {
        await interaction.reply({
          content: "❌ You don't have permission to use this command",
          ephemeral: true
        });
        return;
      }

      try {
        const id = interaction.options.getString("id", true);
        const u: any = {};

        const name = interaction.options.getString("name");
        const max = interaction.options.getInteger("max");
        const fee = interaction.options.getInteger("fee");
        const prizePool = interaction.options.getInteger("prizepool");
        const prizesInput = interaction.options.getString("prizes");
        const emotePreset = interaction.options.getString("emotepreset");
        const disabledEmotesInput = interaction.options.getString("disabledemotes");

        if (name) u.TournamentName = name;
        if (max) u.MaxInvites = max;
        if (fee !== null) u.EntryFee = fee;
        if (prizePool !== null) u.PrizePool = prizePool;
        if (prizesInput) u.Prizes = parsePrizes(prizesInput);

        if (emotePreset) {
          u["Properties.DisabledEmotes"] = [parseInt(emotePreset)];
        } else if (disabledEmotesInput) {
          u["Properties.DisabledEmotes"] = parseEmotes(disabledEmotesInput);
        }

        if (!Object.keys(u).length) {
          await interaction.reply({ content: "no changes", ephemeral: true });
          return;
        }

        const res = await Tournament.updateOne({ TournamentId: id }, { $set: u });

        if (res.matchedCount === 0) {
          await interaction.reply({ content: "not found", ephemeral: true });
          return;
        }

        const e = new EmbedBuilder()
          .setTitle("updated")
          .setDescription(`updated \`${id}\``)
          .setColor("#43b581")
          .setTimestamp();

        for (const [k, v] of Object.entries(u)) {
          if (k === "Properties.DisabledEmotes" && Array.isArray(v)) {
            e.addFields({ name: "disabled emotes", value: getEmoteNames(v), inline: true });
          } else if (k === "Prizes" && Array.isArray(v)) {
            e.addFields({
              name: "prizes",
              value: v.map((p: any) => `#${p.position}: ${p.amount}`).join(" | ") || "none",
              inline: false,
            });
          } else {
            e.addFields({ name: k, value: String(v), inline: true });
          }
        }

        await interaction.reply({ embeds: [e] });

        // Atualiza o embed do torneio no Discord com os novos dados (ex: premiação)
        UpdateTournamentEmbed(id).catch((err) => {
          console.error("Failed to refresh tournament embed after edit:", err);
        });
      } catch (err) {
        console.error("edit error:", err);
        await SafeErrorReply(interaction, "failed");
      }
    }

    // HANDLER DO COMANDO /wo
    if (cmd === "wo") {
      if (!hasPermission(interaction)) {
        await interaction.reply({
          content: "❌ You don't have permission to use this command",
          ephemeral: true,
        });
        return;
      }

      await interaction.deferReply();

      try {
        const tournamentId = interaction.options.getString("tournamentid", true);
        const playerId = interaction.options.getString("playerid", true);

        // Busca o torneio
        const tour = await Tournament.findOne({ TournamentId: tournamentId });
        if (!tour) {
          await interaction.editReply({ content: "❌ Torneio não encontrado." });
          return;
        }

        // Busca o jogador
        const playerUser = await BackboneUser.findOne({ UserId: playerId });
        if (!playerUser) {
          await interaction.editReply({ content: "❌ Jogador não encontrado." });
          return;
        }

        // Verifica se o jogador está no torneio e tem partida ativa
        const info = playerUser.Tournaments?.get(tournamentId);
        if (!info?.UserMatch?.id) {
          await interaction.editReply({
            content: "❌ Jogador não tem partida ativa no momento. Verifique se o torneio está rodando e o jogador está em uma partida.",
          });
          return;
        }

        // Busca a partida no banco
        const match = await Match.findOne({ id: info.UserMatch.id });
        if (!match) {
          await interaction.editReply({ content: "❌ Partida não encontrada no banco de dados." });
          return;
        }

        // Verifica se a partida já foi encerrada
        if (
          match.status === TournamentMatchStatus.Closed ||
          match.status === TournamentMatchStatus.GameFinished
        ) {
          await interaction.editReply({ content: "❌ Partida já está encerrada." });
          return;
        }

        // Descobre o time do jogador na partida
        const userInMatch = match.users.find((u) => u["@user-id"] === playerId);
        if (!userInMatch) {
          await interaction.editReply({ content: "❌ Jogador não encontrado dentro da partida." });
          return;
        }

        const userTeamId = userInMatch["@team-id"];

        // Aplica o WO: time do jogador ganha, todos os outros perdem
        for (const u of match.users) {
          if (u["@team-id"] === userTeamId) {
            u["@match-winner"] = "1";
            u["@match-points"] = "1";
            u["@team-score"] = "1";
            u["@checked-in"] = "1";
          } else {
            u["@match-winner"] = "0";
            u["@match-points"] = "0";
            u["@team-score"] = "0";
          }
        }

        match.status = TournamentMatchStatus.GameFinished;
        await match.save();

        // Chama o Qualify para processar o avanço de fase/bracket
        await Qualify(playerUser, tour);

        const e = new EmbedBuilder()
          .setTitle("WO aplicado com sucesso")
          .setColor("#43b581")
          .addFields(
            { name: "Torneio", value: `\`${tournamentId}\``, inline: true },
            { name: "Jogador", value: `\`${playerId}\` — **${playerUser.Username}**`, inline: true },
            { name: "Partida", value: `\`${match.id}\``, inline: false },
            { name: "Round", value: `${match.roundid}`, inline: true },
            { name: "Phase", value: `${match.phaseid}`, inline: true },
          )
          .setTimestamp();

        await interaction.editReply({ embeds: [e] });
      } catch (err) {
        console.error("wo error:", err);
        await SafeErrorReply(interaction, `❌ Erro ao aplicar WO: ${err}`);
      }
    }

    // HANDLER DO COMANDO /invite
    if (cmd === "invite") {
      if (!hasPermission(interaction)) {
        await interaction.reply({
          content: "❌ You don't have permission to use this command",
          ephemeral: true,
        });
        return;
      }

      await interaction.deferReply();

      try {
        const tournamentId = interaction.options.getString("tournamentid", true);
        const usersInput = interaction.options.getString("users_id", true);

        const userIds = usersInput
          .split(",")
          .map((id) => id.trim())
          .filter(Boolean);

        if (userIds.length === 0) {
          await interaction.editReply({ content: "❌ Nenhum ID de jogador válido foi informado." });
          return;
        }

        const tour = await Tournament.findOne({ TournamentId: tournamentId });
        if (!tour) {
          await interaction.editReply({ content: "❌ Torneio não encontrado." });
          return;
        }

        const existingInvited = tour.Properties?.InvitedIds || [];
        const alreadyInvited = userIds.filter((id) => existingInvited.includes(id));
        const newIds = userIds.filter((id) => !existingInvited.includes(id));

        if (newIds.length > 0) {
          await Tournament.updateOne(
            { TournamentId: tournamentId },
            { $addToSet: { "Properties.InvitedIds": { $each: newIds } } }
          );
        }

        // Verifica quais IDs correspondem a jogadores existentes na base (só pra informar no embed)
        const foundUsers = await BackboneUser.find({ UserId: { $in: userIds } })
          .select("UserId Username")
          .lean();
        const usernameById = new Map(foundUsers.map((u) => [u.UserId, u.Username]));

        const unknownIds = userIds.filter((id) => !usernameById.has(id));

        const e = new EmbedBuilder()
          .setTitle("✅ Convite(s) processado(s)")
          .setColor("#43b581")
          .addFields(
            { name: "Torneio", value: `\`${tournamentId}\` — **${tour.TournamentName}**`, inline: false },
            {
              name: `Convidados adicionados (${newIds.length})`,
              value:
                newIds.length > 0
                  ? newIds.map((id) => `\`${id}\`${usernameById.has(id) ? ` — ${usernameById.get(id)}` : ""}`).join("\n")
                  : "nenhum novo (todos já estavam convidados)",
              inline: false,
            }
          )
          .setTimestamp();

        if (alreadyInvited.length > 0) {
          e.addFields({
            name: `Já estavam convidados (${alreadyInvited.length})`,
            value: alreadyInvited.map((id) => `\`${id}\``).join(", "),
            inline: false,
          });
        }

        if (unknownIds.length > 0) {
          e.addFields({
            name: "⚠️ IDs não encontrados na base de jogadores",
            value: unknownIds.map((id) => `\`${id}\``).join(", "),
            inline: false,
          });
        }

        if (!tour.Properties?.IsInvitationOnly) {
          e.addFields({
            name: "⚠️ Aviso",
            value: "Este torneio não está marcado como invite-only, então a lista de convidados não vai restringir a inscrição.",
            inline: false,
          });
        }

        await interaction.editReply({ embeds: [e] });
      } catch (err) {
        console.error("invite error:", err);
        await SafeErrorReply(interaction, `❌ Erro ao convidar jogador(es): ${err}`);
      }
    }

    // HANDLER DO COMANDO /template
    if (cmd === "template") {
      const sub = interaction.options.getSubcommand();

      if (sub === "save") {
        if (!hasPermission(interaction)) {
          await interaction.reply({
            content: "❌ You don't have permission to use this command",
            ephemeral: true,
          });
          return;
        }

        await interaction.deferReply();

        try {
          const templateName = interaction.options.getString("templatename", true);
          const name = interaction.options.getString("name", true);
          const max = interaction.options.getInteger("players", true);
          const region = interaction.options.getString("region", true);
          const typeStr = interaction.options.getString("type", true);
          const rounds = interaction.options.getInteger("rounds", true);
          const party = interaction.options.getInteger("party") || 2;
          const fee = interaction.options.getInteger("fee") || 0;
          const prizePool = interaction.options.getInteger("prizepool") || 0;
          const prizesInput = interaction.options.getString("prizes");
          const prizes = prizesInput ? parsePrizes(prizesInput) : [];
          const maxTeams = interaction.options.getInteger("maxteams") || 200;
          const mapsInput = interaction.options.getString("maps") || "Block Dash";
          const phasesInput = interaction.options.getString("phases");
          const emotePreset = interaction.options.getString("emotepreset");
          const disabledEmotesInput = interaction.options.getString("disabledemotes");
          const img = interaction.options.getString("image") || "https://i.imgur.com/U8gui4n.png";
          const color = interaction.options.getString("color") || "#daef20";
          const inviteOnly = interaction.options.getBoolean("invite") || false;

          const phases = BuildPhases(typeStr, rounds, maxTeams, mapsInput, phasesInput);

          let disabledEmotes: number[] = [];
          if (emotePreset) {
            disabledEmotes = [parseInt(emotePreset)];
          } else if (disabledEmotesInput) {
            disabledEmotes = parseEmotes(disabledEmotesInput);
          }

          if (!interaction.guildId) {
            await interaction.editReply({ content: "❌ Esse comando só pode ser usado dentro de um servidor." });
            return;
          }

          await TournamentTemplate.findOneAndUpdate(
            { GuildId: interaction.guildId, Name: templateName },
            {
              GuildId: interaction.guildId,
              Name: templateName,
              CreatedBy: interaction.user.id,
              CreatedAt: new Date(),
              Data: {
                TournamentName: name,
                MaxInvites: max,
                TournamentImage: img,
                TournamentColor: color,
                EntryFee: fee,
                PrizePool: prizePool,
                Prizes: prizes,
                PartySize: party,
                Status: 1,
                TournamentType: 1,
                Phases: phases,
                Region: region,
                RoundCount: rounds,
                CurrentPhaseId: 0,
                MinPlayersPerMatch: 2,
                MaxPlayersPerMatch: 2,
                Properties: {
                  IsInvitationOnly: inviteOnly,
                  InvitedIds: [],
                  DisabledEmotes: disabledEmotes,
                  AdminIds: [],
                  StreamURL: "",
                },
              },
            },
            { upsert: true, new: true }
          );

          const e = new EmbedBuilder()
            .setTitle("✅ Template salvo")
            .setColor(color as any)
            .setDescription(
              `Use \`/quickcreate templatename:${templateName} start:<minutos>\` pra criar um torneio com essa config.`
            )
            .addFields(
              { name: "template", value: `\`${templateName}\``, inline: true },
              { name: "nome do torneio", value: name, inline: true },
              { name: "região", value: region.toUpperCase(), inline: true },
              { name: "max players", value: max.toString(), inline: true },
              { name: "party", value: party.toString(), inline: true },
              { name: "fee", value: fee.toString(), inline: true },
              { name: "invite only", value: inviteOnly ? "sim" : "não", inline: true }
            )
            .setTimestamp();

          await interaction.editReply({ embeds: [e] });
        } catch (err) {
          console.error("template save error:", err);
          await SafeErrorReply(interaction, `❌ Erro ao salvar template: ${err}`);
        }
      }

      if (sub === "list") {
        await interaction.deferReply({ ephemeral: true });

        try {
          if (!interaction.guildId) {
            await interaction.editReply({ content: "❌ Esse comando só pode ser usado dentro de um servidor." });
            return;
          }

          const templates = await TournamentTemplate.find({ GuildId: interaction.guildId })
            .sort({ CreatedAt: -1 })
            .lean();

          if (!templates.length) {
            await interaction.editReply({
              content: "nenhum template salvo ainda neste servidor. use `/template save` pra criar um.",
            });
            return;
          }

          const e = new EmbedBuilder()
            .setTitle("📋 Templates salvos")
            .setColor("#5865f2")
            .setDescription(`${templates.length} template(s) encontrado(s)`)
            .setTimestamp();

          for (const t of templates) {
            e.addFields({
              name: t.Name,
              value: `torneio: **${t.Data.TournamentName}** | região: ${t.Data.Region.toUpperCase()} | max: ${
                t.Data.MaxInvites
              } | party: ${t.Data.PartySize} | fee: ${t.Data.EntryFee} | invite only: ${
                t.Data.Properties?.IsInvitationOnly ? "sim" : "não"
              }`,
              inline: false,
            });
          }

          await interaction.editReply({ embeds: [e] });
        } catch (err) {
          console.error("template list error:", err);
          await SafeErrorReply(interaction, `❌ Erro ao listar templates: ${err}`);
        }
      }

      if (sub === "delete") {
        if (!hasPermission(interaction)) {
          await interaction.reply({
            content: "❌ You don't have permission to use this command",
            ephemeral: true,
          });
          return;
        }

        await interaction.deferReply();

        try {
          if (!interaction.guildId) {
            await interaction.editReply({ content: "❌ Esse comando só pode ser usado dentro de um servidor." });
            return;
          }

          const templateName = interaction.options.getString("templatename", true);
          const res = await TournamentTemplate.deleteOne({ GuildId: interaction.guildId, Name: templateName });

          if (res.deletedCount === 0) {
            await interaction.editReply({ content: "❌ Template não encontrado." });
            return;
          }

          await interaction.editReply({ content: `✅ Template \`${templateName}\` apagado.` });
        } catch (err) {
          console.error("template delete error:", err);
          await SafeErrorReply(interaction, `❌ Erro ao apagar template: ${err}`);
        }
      }
    }

    // HANDLER DO COMANDO /quickcreate
    if (cmd === "quickcreate") {
      if (!hasPermission(interaction)) {
        await interaction.reply({
          content: "❌ You don't have permission to create Classic Tournaments",
          ephemeral: true,
        });
        return;
      }

      await interaction.deferReply();

      try {
        if (!interaction.guildId) {
          await interaction.editReply({ content: "❌ Esse comando só pode ser usado dentro de um servidor." });
          return;
        }

        const templateName = interaction.options.getString("templatename", true);
        const start = interaction.options.getInteger("start", true);
        const nameOverride = interaction.options.getString("name");
        const playersOverride = interaction.options.getInteger("players");
        const feeOverride = interaction.options.getInteger("fee");

        const template = await TournamentTemplate.findOne({
          GuildId: interaction.guildId,
          Name: templateName,
        }).lean();

        if (!template) {
          await interaction.editReply({
            content: `❌ Template \`${templateName}\` não encontrado. Use \`/template list\` pra ver os disponíveis.`,
          });
          return;
        }

        const data = template.Data;
        const id = Date.now().toString();
        const startTime = new Date(Date.now() + start * 60000);
        const finalName = nameOverride || data.TournamentName;
        const finalMax = playersOverride ?? data.MaxInvites;
        const finalFee = feeOverride ?? data.EntryFee;

        await CreateTournament({
          ...data,
          TournamentId: id,
          TournamentName: finalName,
          MaxInvites: finalMax,
          EntryFee: finalFee,
          CurrentInvites: 0,
          StartTime: startTime,
          SignupStart: new Date(),
          PrizepoolId: GeneratePrizepoolId().toString(),
        });

        const e = new EmbedBuilder()
          .setTitle("✅ Torneio criado a partir de template")
          .setColor((data.TournamentColor as any) || "#daef20")
          .setDescription(`**${finalName}**`)
          .addFields(
            { name: "id", value: `\`${id}\``, inline: false },
            { name: "template", value: `\`${templateName}\``, inline: true },
            { name: "max", value: finalMax.toString(), inline: true },
            { name: "region", value: data.Region.toUpperCase(), inline: true },
            { name: "party", value: data.PartySize.toString(), inline: true },
            { name: "fee", value: finalFee.toString(), inline: true },
            { name: "starts", value: `<t:${Math.floor(startTime.getTime() / 1000)}:R>`, inline: false }
          )
          .setTimestamp();

        if (data.TournamentImage) e.setThumbnail(data.TournamentImage);

        await interaction.editReply({ embeds: [e] });
      } catch (err) {
        console.error("quickcreate error:", err);
        await SafeErrorReply(interaction, `❌ Erro ao criar torneio: ${err}`);
      }
    }

    // HANDLER DO COMANDO /halloffame
    if (cmd === "halloffame") {
      if (!hasPermission(interaction)) {
        await interaction.reply({
          content: "❌ You don't have permission to use this command",
          ephemeral: true,
        });
        return;
      }

      await interaction.deferReply();

      try {
        const tournamentId = interaction.options.getString("tournamentid", true);

        // Verifica se o torneio existe
        const tour = await Tournament.findOne({ TournamentId: tournamentId });
        if (!tour) {
          await interaction.editReply({ content: "❌ Torneio não encontrado." });
          return;
        }

        // Envia o Hall da Fama
        const success = await SendHallOfFameToDiscord(tournamentId);

        if (success) {
          const e = new EmbedBuilder()
            .setTitle("✅ Hall da Fama enviado")
            .setColor("#43b581")
            .addFields(
              { name: "Torneio", value: `\`${tournamentId}\``, inline: true },
              { name: "Nome", value: tour.TournamentName, inline: true },
            )
            .setTimestamp();

          await interaction.editReply({ embeds: [e] });
        } else {
          await interaction.editReply({ 
            content: "❌ Erro ao enviar Hall da Fama. Verifique os logs do servidor." 
          });
        }
      } catch (err) {
        console.error("halloffame error:", err);
        await SafeErrorReply(interaction, `❌ Erro ao enviar Hall da Fama: ${err}`);
      }
    }

    // HANDLER DO COMANDO /leaderboard
    if (cmd === "leaderboard") {
      if (!hasPermission(interaction)) {
        await interaction.reply({
          content: "❌ You don't have permission to use this command",
          ephemeral: true,
        });
        return;
      }

      await interaction.deferReply();

      try {
        const limit = interaction.options.getInteger("limit") || 10;

        // Limita a 10 jogadores no máximo
        if (limit < 1 || limit > 10) {
          await interaction.editReply({ 
            content: "❌ O limite deve ser entre 1 e 10 jogadores." 
          });
          return;
        }

        // Envia o Leaderboard
        const success = await SendLeaderboardToDiscord(limit);

        if (success) {
          const e = new EmbedBuilder()
            .setTitle("✅ Leaderboard enviado")
            .setColor("#FFD700")
            .addFields(
              { name: "Top Players", value: `${limit}`, inline: true },
              { name: "Status", value: "Enviado com sucesso", inline: true },
            )
            .setTimestamp();

          await interaction.editReply({ embeds: [e] });
        } else {
          await interaction.editReply({ 
            content: "❌ Erro ao enviar Leaderboard. Verifique se há jogadores com vitórias." 
          });
        }
      } catch (err) {
        console.error("leaderboard error:", err);
        await SafeErrorReply(interaction, `❌ Erro ao enviar Leaderboard: ${err}`);
      }
    }
  }
});