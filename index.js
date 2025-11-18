require("dotenv").config();
const fs = require("fs");
const express = require("express");
const app = express();

const {
  Client,
  GatewayIntentBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  EmbedBuilder,
  PermissionsBitField,
  ChannelType,
  ActivityType
} = require("discord.js");

// -----------------------------
// 🚀 Discord Client
// -----------------------------
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

// -----------------------------
// 🌐 Render 7/24 Keep-Alive
// -----------------------------
app.get("/", (req, res) => res.send("Bot aktif!"));
app.listen(process.env.PORT || 3000, () =>
  console.log("🌐 Render Keep-Alive aktif. Bot kapanmayacak!")
);

// -----------------------------
// 📁 Ticket Veritabanı
// -----------------------------
const ticketDataPath = "./tickets.json";
if (!fs.existsSync(ticketDataPath)) fs.writeFileSync(ticketDataPath, "[]");

// -----------------------------
// 🤖 Bot Hazır Olduğunda
// -----------------------------
client.once("ready", () => {
  console.log(`✔️ ${client.user.tag} başarıyla aktif!`);

  // 🔥 Bot Durum Ayarı
  client.user.setPresence({
    status: "dnd",
    activities: [
      {
        name: "Hatanra Support",
        type: ActivityType.Playing
      }
    ]
  });

  console.log("Durum ayarlandı: Rahatsız Etmeyin – Hatanra Support oynuyor");
});

// -----------------------------
// 🎫 Ticket Ana Mesaj Komutu: !ticket
// -----------------------------
client.on("messageCreate", async (message) => {
  if (message.author.bot) return;

  if (message.content === "!ticket") {

    // ❗ SADECE BU ROL KULLANABİLİR
    const requiredRole = "1393925555707052074";

    if (!message.member.roles.cache.has(requiredRole)) {
      return message.reply("❌ Bu komutu kullanabilmek için yetkiniz yok!");
    }

    const embed = new EmbedBuilder()
      .setColor("#2f3136")
      .setTitle("🎫 Hatanra Cheat Destek Sistemi")
      .setDescription(
        "Talep açtığınızda **selam, merhaba, birisi bakabilir mi** gibi yazmak yerine **direkt sorununuzu belirtirseniz** daha hızlı yardımcı olabiliriz. 💬\n\n" +
        "**Yetkili etiketlemenize gerek yoktur.** Ticketlara aktif şekilde bakıyoruz. Gereksiz etiket sadece meşgul eder. 🚫\n\n" +
        "Destek talebinde **hakaret, tehdit, kötü üslup** kullanırsanız ticket yetkililer tarafından sonlandırılabilir. ⚠️\n\n" +
        "Aşağıdan bir kategori seçerek destek talebi oluşturabilirsiniz:"
      )
      .setThumbnail(
        "https://cdn.discordapp.com/attachments/1303612778687744052/1303705533287702600/phoenixlogo.png"
      );

    const menu = new StringSelectMenuBuilder()
      .setCustomId("ticket_menu")
      .setPlaceholder("Bir kategori seçin")
      .addOptions([
        { label: "Genel Destek", value: "destek" },
        { label: "Yetkili Alım", value: "yetkili" },
        { label: "Partnerlik", value: "partnerlik" },
        { label: "Diğer", value: "diger" }
      ]);

    await message.channel.send({
      embeds: [embed],
      components: [new ActionRowBuilder().addComponents(menu)]
    });
  }
});

// -----------------------------
// 🎛️ Ticket Açma
// -----------------------------
client.on("interactionCreate", async (interaction) => {
  if (!interaction.isStringSelectMenu()) return;
  if (interaction.customId !== "ticket_menu") return;

  // ❗ SADECE BU ROL KULLANABİLİR
  const requiredRole = "1393925555707052074";

  if (!interaction.member.roles.cache.has(requiredRole)) {
    return interaction.reply({
      content: "❌ Bu komutu kullanabilmek için yetkiniz yok!",
      ephemeral: true
    });
  }

  const categoryId = process.env.CATEGORY_ID;
  const yetkiliRolId = process.env.STAFF_ROLE_ID;
  const ticketName = `ticket-${interaction.user.username.toLowerCase()}`;

  const existing = interaction.guild.channels.cache.find(
    (c) => c.name === ticketName
  );

  if (existing)
    return interaction.reply({
      content: "❗ Zaten açık bir ticket'in var.",
      ephemeral: true
    });

  const channel = await interaction.guild.channels.create({
    name: ticketName,
    type: ChannelType.GuildText,
    parent: categoryId,
    permissionOverwrites: [
      {
        id: interaction.guild.id,
        deny: [PermissionsBitField.Flags.ViewChannel]
      },
      {
        id: interaction.user.id,
        allow: [
          PermissionsBitField.Flags.ViewChannel,
          PermissionsBitField.Flags.SendMessages
        ]
      },
      {
        id: yetkiliRolId,
        allow: [
          PermissionsBitField.Flags.ViewChannel,
          PermissionsBitField.Flags.SendMessages
        ]
      }
    ]
  });

  const embed = new EmbedBuilder()
    .setColor("#5865F2")
    .setTitle("🎫 Ticket Açıldı")
    .setDescription(
      `Merhaba ${interaction.user}, destek ekibi en kısa sürede ilgilenecektir.\n\nKategori: **${interaction.values[0]}**`
    )
    .setTimestamp();

  const closeButton = new ButtonBuilder()
    .setCustomId("close_ticket")
    .setLabel("📁 Ticket Kapat")
    .setStyle(ButtonStyle.Danger);

  await channel.send({
    content: `<@&${yetkiliRolId}>`,
    embeds: [embed],
    components: [new ActionRowBuilder().addComponents(closeButton)]
  });

  interaction.reply({
    content: `✅ Ticket başarıyla açıldı: ${channel}`,
    ephemeral: true
  });

  // Veritabanı Kaydet
  const allTickets = JSON.parse(fs.readFileSync(ticketDataPath));
  allTickets.push({
    userId: interaction.user.id,
    channelId: channel.id,
    category: interaction.values[0],
    createdAt: new Date()
  });
  fs.writeFileSync(ticketDataPath, JSON.stringify(allTickets, null, 2));
});

// -----------------------------
// ❌ Ticket Kapatma
// -----------------------------
client.on("interactionCreate", async (interaction) => {
  if (!interaction.isButton()) return;
  if (interaction.customId !== "close_ticket") return;

  const channel = interaction.channel;

  await interaction.reply({
    content: "📁 Ticket kapatılıyor (3 saniye)...",
    ephemeral: true
  });

  setTimeout(() => channel.delete().catch(() => {}), 3000);
});

// -----------------------------
// 🔐 Botu Başlat
// -----------------------------
client.login(process.env.TOKEN);
