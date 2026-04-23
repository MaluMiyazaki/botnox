require('dotenv').config();

// KEEP ALIVE (Render)
const PORT = process.env.PORT || 3000;
require('http').createServer((req, res) => {
    res.end('Bot online 🦈');
}).listen(PORT);

const {
    Client,
    GatewayIntentBits,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

const TOKEN = process.env.TOKEN;

// ================= VARIÁVEIS =================

let horaBase = null;
let minutoBase = null;
let tempoRealBase = null;

let escalados = [];
let mensagemEmbed = null;

// ================= TEMPO =================

function getHoraJogoAtual() {
    if (!tempoRealBase) return null;

    const agora = Date.now();
    const diffSegundos = Math.floor((agora - tempoRealBase) / 1000);

    const minutosJogo = diffSegundos / 10;
    let totalMin = horaBase * 60 + minutoBase + minutosJogo;

    totalMin = totalMin % (24 * 60);

    return {
        hora: Math.floor(totalMin / 60),
        minuto: Math.floor(totalMin % 60)
    };
}

function segundosAtePista() {
    const jogo = getHoraJogoAtual();
    if (!jogo) return null;

    let atual = jogo.hora * 60 + jogo.minuto;

    if (atual <= 300) return 0;

    let restanteMin = (1440 - atual);
    return restanteMin * 10;
}

function horarioRealPista() {
    const segundos = segundosAtePista();
    if (segundos === null) return null;

    const agora = new Date();
    const futuro = new Date(agora.getTime() + segundos * 1000);

    return `${String(futuro.getHours()).padStart(2, '0')}:${String(futuro.getMinutes()).padStart(2, '0')}`;
}

function formatarTempo(segundos) {
    let h = Math.floor(segundos / 3600);
    let m = Math.floor((segundos % 3600) / 60);
    let s = segundos % 60;

    return `${h}h ${m}m ${s}s`;
}

// ================= EMBED =================

function criarEmbed() {
    const jogo = getHoraJogoAtual();
    const tempo = segundosAtePista();
    const horarioReal = horarioRealPista();

    let lista = escalados.map((id, i) => `\`${i + 1}.\` <@${id}>`).join('\n');
    if (!lista) lista = '```diff\n- Nenhum jogador escalado\n```';

    const status = tempo === 0 ? '🔥 **PISTA ABERTA**' : '🔒 **PISTA FECHADA**';

    return new EmbedBuilder()
        .setTitle('🦈┃SISTEMA DE PISTA')
        .setDescription(
            `> ${status}\n\nClique no botão abaixo para entrar na escala.\n\`Máx: 20 jogadores\``
        )
        .addFields(
            {
                name: '🎮┃HORÁRIO IN-GAME',
                value: jogo
                    ? `\`\`\`\n${String(jogo.hora).padStart(2, '0')}:${String(jogo.minuto).padStart(2, '0')}\n\`\`\``
                    : '`Não definido`',
                inline: true
            },
            {
                name: '⏳┃CONTAGEM',
                value: tempo === 0
                    ? '```diff\n+ DISPONÍVEL AGORA\n```'
                    : `\`\`\`\n${formatarTempo(tempo)}\n\`\`\``,
                inline: true
            },
            {
                name: '⏰┃PRÓXIMA PISTA',
                value: tempo === 0
                    ? '```fix\nAGORA\n```'
                    : `\`\`\`fix\n${horarioReal}\n\`\`\``
            },
            {
                name: '📋┃ESCALA',
                value: lista
            }
        )
        .setColor(tempo === 0 ? 0xFF0000 : 0x0d0d0d)
        .setFooter({ text: `🦈 ${escalados.length}/20 jogadores` })
        .setTimestamp();
}

// ================= BOTÕES =================

function criarBotoes() {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('entrar')
            .setLabel('🦈 Entrar')
            .setStyle(ButtonStyle.Danger),

        new ButtonBuilder()
            .setCustomId('sair')
            .setLabel('❌ Sair')
            .setStyle(ButtonStyle.Secondary)
    );
}

async function atualizarEmbed() {
    if (!mensagemEmbed) return;

    await mensagemEmbed.edit({
        embeds: [criarEmbed()],
        components: [criarBotoes()]
    });
}

// ================= READY =================

client.on('ready', () => {
    console.log(`🦈 Online como ${client.user.tag}`);

    setInterval(() => {
        atualizarEmbed();
    }, 5000);
});

// ================= COMANDOS =================

client.on('messageCreate', async (msg) => {
    if (msg.author.bot) return;

    if (msg.content.startsWith('!sethora')) {
        const [h, m] = msg.content.split(' ')[1].split(':').map(Number);

        horaBase = h;
        minutoBase = m;
        tempoRealBase = Date.now();

        escalados = [];

        mensagemEmbed = await msg.channel.send({
            embeds: [criarEmbed()],
            components: [criarBotoes()]
        });

        msg.reply('✅ Hora definida!');
    }

    if (msg.content.startsWith('!atualizarhora')) {
        const [h, m] = msg.content.split(' ')[1].split(':').map(Number);

        horaBase = h;
        minutoBase = m;
        tempoRealBase = Date.now();

        escalados = [];

        await atualizarEmbed();

        msg.reply('🔄 Hora atualizada!');
    }
});

// ================= BOTÕES =================

client.on('interactionCreate', async (interaction) => {
    if (!interaction.isButton()) return;

    const userId = interaction.user.id;

    if (interaction.customId === 'entrar') {
        if (escalados.includes(userId)) {
            return interaction.reply({ content: 'Já está na escala!', ephemeral: true });
        }

        if (escalados.length >= 20) {
            return interaction.reply({ content: 'Escala cheia!', ephemeral: true });
        }

        escalados.push(userId);
        await atualizarEmbed();

        return interaction.reply({ content: 'Entrou na escala!', ephemeral: true });
    }

    if (interaction.customId === 'sair') {
        escalados = escalados.filter(id => id !== userId);

        await atualizarEmbed();

        return interaction.reply({ content: 'Saiu da escala!', ephemeral: true });
    }
});

client.login(TOKEN);