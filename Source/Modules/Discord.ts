import { EmbedBuilder, WebhookClient } from "discord.js";
import { GetHallOfFame, HallOfFameResult } from "../Backbone/Logic/HallOfFame";
import { GetLeaderboard, LeaderboardResult } from "../Backbone/Logic/Leaderboard";
import { LeaderboardMessage } from "../Models/LeaderboardMessage";

/**
 * Envia o Hall da Fama de um torneio para o Discord
 */
export async function SendHallOfFameToDiscord(tournamentId: string): Promise<boolean> {
  try {
    // Usa webhook específico para Hall da Fama, ou o padrão se não existir
    const webhookUrl = process.env.WEBHOOK_HALLOFFAME || process.env.WEBHOOK_URI;
    if (!webhookUrl) {
      console.error("Hall of Fame: WEBHOOK_HALLOFFAME or WEBHOOK_URI not configured");
      return false;
    }

    // Busca os dados do Hall da Fama
    const hallOfFame = await GetHallOfFame(tournamentId);
    if (!hallOfFame) {
      console.error("Hall of Fame: Could not fetch tournament data");
      return false;
    }

    // Cria o webhook client
    const webhook = new WebhookClient({ url: webhookUrl });

    // Define os emojis para cada posição
    const positionEmojis: { [key: number]: string } = {
      1: "<:ouromedal:1527008458912694392>",
      2: "<:prata_medal:1527008359155368088>",
      3: "<:bronze_medal:1527008411877638235>",
    };

    // Monta a descrição do embed
    let description = `<:xnd_megafone:1126526734041366528> O torneio foi oficialmente finalizado — este é o **Top ${hallOfFame.topPlayers.length}** dos melhores players que jogaram! <:xnd_bomba:1126539019308773396>\n\n`;
    description += `Em todos os rounds tiveram a chance de provar a sua habilidade, e esses foram os players que souberam melhor demonstrar a sua habilidade.\n\n`;
    description += `**Parabéns para todos os joogadores** <:xnd_dab:1128487235231154326> — Nunca desistam de vencer!\n\n`;

    // Adiciona os jogadores formatados
    let playersText = "<:fperdedor:1527009184091078760>";
    for (const player of hallOfFame.topPlayers) {
      const emoji = positionEmojis[player.position] || "<:fperdedor:1527009184091078760>";
      
      if (player.position <= 3) {
        // Top 3 em destaque
        playersText += `\n${emoji} **${player.position}${getOrdinalSuffix(player.position)} Lugar**\n`;
        playersText += `**${player.nick}**`;
        
        // Se for bracket, mostra até que rodada chegou
        if (hallOfFame.isBracket && player.lastRoundReached) {
          playersText += ` — Round ${player.lastRoundReached}`;
        }
        playersText += `\n`;
      } else {
        // 4º ao 10º em formato compacto
        playersText += `\n<:fperdedor:1527009184091078760> **${player.position}${getOrdinalSuffix(player.position)} Lugar**\n`;
        playersText += `${player.nick}`;
        
        // Se for bracket, mostra até que rodada chegou
        if (hallOfFame.isBracket && player.lastRoundReached) {
          playersText += ` — Round ${player.lastRoundReached}`;
        }
        playersText += `\n`;
      }
    }

    // Cria o embed
    const embed = new EmbedBuilder()
      .setTitle(`<:trofeu:1527007054789873826> ${hallOfFame.tournamentName}`)
      .setDescription(description)
      .setColor((hallOfFame.tournamentColor || "#FF0000") as any)
      .addFields({
        name: "\u200B",
        value: playersText,
        inline: false,
      })
      .setFooter({
        text: `${hallOfFame.totalParticipants} participants • Region: ${hallOfFame.region.toUpperCase()}`,
      })

    // Adiciona a imagem do torneio se existir
    if (hallOfFame.tournamentImage) {
      embed.setThumbnail(hallOfFame.tournamentImage);
    }

    // Envia para o Discord
    await webhook.send({
      content: "**Resultado do Torneio** <:xandao_guys:1526991964405371020>",
      embeds: [embed],
      username: "Sistema de Torneios",
    });

    console.log(`Hall of Fame: Successfully sent for tournament ${tournamentId}`);
    return true;
  } catch (err) {
    console.error("Hall of Fame: Error sending to Discord:", err);
    return false;
  }
}

/**
 * Retorna o sufixo ordinal para um número (1st, 2nd, 3rd, 4th, etc.)
 */
function getOrdinalSuffix(num: number): string {
  const j = num % 10;
  const k = num % 100;
  if (j === 1 && k !== 11) {
    return "st";
  }
  if (j === 2 && k !== 12) {
    return "nd";
  }
  if (j === 3 && k !== 13) {
    return "rd";
  }
  return "th";
}

/**
 * Envia o Hall da Fama com dados customizados (para testes)
 */
export async function SendCustomHallOfFame(data: HallOfFameResult): Promise<boolean> {
  try {
    // Usa webhook específico para Hall da Fama, ou o padrão se não existir
    const webhookUrl = process.env.WEBHOOK_HALLOFFAME || process.env.WEBHOOK_URI;
    if (!webhookUrl) {
      console.error("Hall of Fame: WEBHOOK_HALLOFFAME or WEBHOOK_URI not configured");
      return false;
    }

    const webhook = new WebhookClient({ url: webhookUrl });

    const positionEmojis: { [key: number]: string } = {
      1: "<:ouromedal:1527008458912694392>",
      2: "<:prata_medal:1527008359155368088>",
      3: "<:bronze_medal:1527008411877638235>",
    };

    // 🔧 FIX: era "hallOfFame" (não existe aqui), o parâmetro certo é "data"
    let description = `<:xnd_megafone:1126526734041366528> O torneio foi oficialmente finalizado — este é o **Top ${data.topPlayers.length}** dos melhores players que jogaram! <:xnd_bomba:1126539019308773396>\n\n`;
    description += `Em todos os rounds tiveram a chance de provar a sua habilidade, e esses foram os players que souberam melhor demonstrar a sua habilidade.\n\n`;
    description += `**Parabéns para todos os joogadores** <:xnd_dab:1128487235231154326> — Nunca desistam de vencer!\n\n`;

    let playersText = "<:fperdedor:1527009184091078760>";
    for (const player of data.topPlayers) {
      const emoji = positionEmojis[player.position] || "<:fperdedor:1527009184091078760>";
      
      if (player.position <= 3) {
        playersText += `\n${emoji} **${player.position}${getOrdinalSuffix(player.position)} Lugar**\n`;
        playersText += `**${player.nick}**`;
        
        // Se for bracket, mostra até que rodada chegou
        if (data.isBracket && player.lastRoundReached) {
          playersText += ` — Round ${player.lastRoundReached}`;
        }
        playersText += `\n`;
      } else {
        playersText += `\n<:fperdedor:1527009184091078760> **${player.position}${getOrdinalSuffix(player.position)} Lugar**\n`;
        playersText += `${player.nick}`;
        
        // Se for bracket, mostra até que rodada chegou
        if (data.isBracket && player.lastRoundReached) {
          playersText += ` — Round ${player.lastRoundReached}`;
        }
        playersText += `\n`;
      }
    }

    const embed = new EmbedBuilder()
      .setTitle(`<:trofeu:1527007054789873826> ${data.tournamentName}`)
      .setDescription(description)
      .setColor((data.tournamentColor || "#FF0000") as any)
      .addFields({
        name: "\u200B",
        value: playersText,
        inline: false,
      })
      .setFooter({
        text: `${data.totalParticipants} participants • Region: ${data.region.toUpperCase()}`,
      })

    if (data.tournamentImage) {
      embed.setThumbnail(data.tournamentImage);
    }

    await webhook.send({
      content: "**Resultado do Torneio** <:xnd_stumbleguys:1286236757162987573>",
      embeds: [embed],
      username: "Sistema de Torneios",
    });

    return true;
  } catch (err) {
    console.error("Hall of Fame: Error sending custom data to Discord:", err);
    return false;
  }
}


/**
 * Envia ou atualiza o Leaderboard Global (Top 10 jogadores por vitórias) no Discord
 * Se já existe uma mensagem, edita ela. Senão, cria uma nova.
 */
export async function SendLeaderboardToDiscord(limit: number = 10): Promise<boolean> {
  try {
    // Limita a 10 jogadores no máximo
    const actualLimit = Math.min(limit, 10);

    // Usa webhook específico para leaderboard, ou fallback para Hall of Fame, ou padrão
    const webhookUrl = process.env.WEBHOOK_LEADERBOARD || process.env.WEBHOOK_HALLOFFAME || process.env.WEBHOOK_URI;
    if (!webhookUrl) {
      console.error("Leaderboard: No webhook configured");
      return false;
    }

    // Busca os dados do leaderboard
    const leaderboard = await GetLeaderboard(actualLimit);
    if (!leaderboard || leaderboard.topPlayers.length === 0) {
      console.error("Leaderboard: No players with tournament wins found");
      return false;
    }

    // Extrai webhook ID e token da URL
    const webhookMatch = webhookUrl.match(/webhooks\/(\d+)\/([^/]+)/);
    if (!webhookMatch) {
      console.error("Leaderboard: Invalid webhook URL format");
      return false;
    }
    const [, webhookId, webhookToken] = webhookMatch;

    // Cria o webhook client
    const webhook = new WebhookClient({ id: webhookId, token: webhookToken });

    // Cria a embed
    const embed = createLeaderboardEmbed(leaderboard);

    // Verifica se já existe uma mensagem salva
    const existingMessage = await LeaderboardMessage.findOne({
      webhookUrl: webhookUrl,
    });

    if (existingMessage) {
      // EDITA a mensagem existente
      try {
        await webhook.editMessage(existingMessage.messageId, {
          content: "**## <:trofeu:1527007054789873826> Ranking de Torneios**",
          embeds: [embed],
        });

        // Atualiza a data de última modificação
        existingMessage.lastUpdated = new Date();
        await existingMessage.save();

        console.log(`Leaderboard: Successfully updated message ${existingMessage.messageId}`);
        return true;
      } catch (editError: any) {
        // Se falhou ao editar (mensagem deletada, etc), cria uma nova
        console.warn(`Leaderboard: Failed to edit message, creating new one. Error: ${editError.message}`);
        await LeaderboardMessage.deleteOne({ _id: existingMessage._id });
      }
    }

    // CRIA uma nova mensagem
    const sentMessage: any = await webhook.send({
      content: "****## <:trofeu:1527007054789873826> Ranking de Torneios**",
      embeds: [embed],
      username: "Sistema de Torneios",
    });

    // Salva o ID da mensagem no banco de dados
    await LeaderboardMessage.create({
      messageId: sentMessage.id,
      channelId: sentMessage.channel_id,
      webhookUrl: webhookUrl,
      webhookId: webhookId,
      webhookToken: webhookToken,
      lastUpdated: new Date(),
    });

    console.log(`Leaderboard: Successfully created new message ${sentMessage.id}`);
    return true;
  } catch (err) {
    console.error("Leaderboard: Error sending to Discord:", err);
    return false;
  }
}

/**
 * Cria a embed do leaderboard
 */
function createLeaderboardEmbed(leaderboard: LeaderboardResult): EmbedBuilder {
  // Define os emojis para cada posição
  const positionEmojis: { [key: number]: string } = {
    1: "<:ouromedal:1527008458912694392>",
    2: "<:prata_medal:1527008359155368088>",
    3: "<:bronze_medal:1527008411877638235>",
  };

  // Monta a descrição do embed
  let description = `<:xnd_stumbleguys:1286236757162987573> Estes são o **Top ${leaderboard.topPlayers.length}** vencedores de torneios com mais vitórias!\n\n`;
  description += `Eles provaram a sua habilidade para estar aqui!\n`;
  description += `Continue se esforçando e competindo para alcançar o Ranking! <:trofeu:1527007054789873826>\n\n`;

  // Adiciona os jogadores formatados
  let playersText = "";
  for (const player of leaderboard.topPlayers) {
    const emoji = positionEmojis[player.position] || "<:fperdedor:1527009184091078760>";
    const wins = player.tournamentsWon;
    const winsText = wins === 1 ? "win" : "wins";
    
    if (player.position <= 3) {
      // Top 3 em destaque
      playersText += `\n${emoji} **${player.position}${getOrdinalSuffix(player.position)} Lugar**\n`;
      playersText += `**${player.username}** — ${wins} ${winsText}\n`;
    } else {
      // 4º ao 10º em formato compacto
      playersText += `\n<:fperdedor:1527009184091078760> **${player.position}${getOrdinalSuffix(player.position)} Lugar**\n`;
      playersText += `${player.username} — ${wins} ${winsText}\n`;
    }
  }

  // Cria o embed
  const embed = new EmbedBuilder()
    .setTitle("<:trofeu:1527007054789873826> Vencedores de Torneios!")
    .setDescription(description)
    .setColor("#FFD700" as any) // Dourado
    .addFields({
      name: "\u200B",
      value: playersText,
      inline: false,
    })
    .setFooter({
      text: `${leaderboard.totalPlayers} Champions • Atualizado pela umtima vez ${new Date().toLocaleDateString()}`,
    })

  return embed;
}

/**
 * Envia leaderboard customizada (para testes)
 */
export async function SendCustomLeaderboard(data: LeaderboardResult): Promise<boolean> {
  try {
    const webhookUrl = process.env.WEBHOOK_LEADERBOARD || process.env.WEBHOOK_HALLOFFAME || process.env.WEBHOOK_URI;
    if (!webhookUrl) {
      console.error("Leaderboard: No webhook configured");
      return false;
    }

    const webhook = new WebhookClient({ url: webhookUrl });

    const positionEmojis: { [key: number]: string } = {
      1: "<:ouromedal:1527008458912694392>",
      2: "<:prata_medal:1527008359155368088>",
      3: "<:bronze_medal:1527008411877638235>",
    };

  // 🔧 FIX: era "leaderboard" (não existe aqui), o parâmetro certo é "data"
  let description = `<:xnd_stumbleguys:1286236757162987573> Estes são o **Top ${data.topPlayers.length}** vencedores de torneios com mais vitórias!\n\n`;
  description += `Eles provaram a sua habilidade para estar aqui!\n`;
  description += `Continue se esforçando e competindo para alcançar o Ranking! <:trofeu:1527007054789873826>\n\n`;

    let playersText = "";
    for (const player of data.topPlayers) {
      const emoji = positionEmojis[player.position] || "<:fperdedor:1527009184091078760>";
      const wins = player.tournamentsWon;
      const winsText = wins === 1 ? "win" : "wins";
      
      if (player.position <= 3) {
        playersText += `\n${emoji} **${player.position}${getOrdinalSuffix(player.position)} Place**\n`;
        playersText += `**${player.username}** — ${wins} ${winsText}\n`;
      } else {
        playersText += `\n<:fperdedor:1527009184091078760> **${player.position}${getOrdinalSuffix(player.position)} Place**\n`;
        playersText += `${player.username} — ${wins} ${winsText}\n`;
      }
    }

    const embed = new EmbedBuilder()
      .setTitle("<:trofeu:1527007054789873826> Vencedores de Torneios")
      .setDescription(description)
      .setColor("#FFD700" as any)
      .addFields({
        name: "\u200B",
        value: playersText,
        inline: false,
      })
      .setFooter({
        text: `${data.totalPlayers} champions • Updated ${data.generatedAt.toLocaleDateString()}`,
      })
      .setTimestamp();

    await webhook.send({
      content: "## <:ouromedal:1527008458912694392> Ranking de Torneios",
      embeds: [embed],
      username: "Sistema de Torneios",
    });

    return true;
  } catch (err) {
    console.error("Leaderboard: Error sending custom data to Discord:", err);
    return false;
  }
}
