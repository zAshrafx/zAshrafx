require("dotenv").config();
const {
  ActionRowBuilder, ActivityType, ButtonBuilder, ButtonStyle, ChannelType,
  Client, EmbedBuilder, Events, GatewayIntentBits, MessageFlags, ModalBuilder,
  PermissionFlagsBits, REST, Routes, SlashCommandBuilder, TextInputBuilder,
  TextInputStyle,
} = require("discord.js");

const OWNER_ID = process.env.OWNER_ID;
const CATEGORY_ID = process.env.CATEGORY_ID;
const STAFF_ROLE_ID = process.env.STAFF_ROLE_ID;
const EPHEMERAL = MessageFlags.Ephemeral;

// ====== عدّل معلومات سيرفرك هنا ======
const SERVER_INFO = `
- اسم السيرفر: (اكتب الاسم)
- IP جافا: (اكتب الـ IP)
- IP بيدروك والمنفذ: (اكتب أو احذف السطر)
- النسخة المدعومة: (مثال 1.20 - 1.21)
- الأنماط: (سرفايفل، سكاي بلوك...)
- القوانين: (لخّصها هنا)
- الرتب والمتجر: (اكتب التفاصيل)
- طريقة الاستئناف على الباند: (اكتب الطريقة)
`;
// =====================================

const SYSTEM_PROMPT = `أنت مساعد دعم فني لسيرفر ماين كرافت. تتكلم مع اللاعبين داخل تذاكر الدعم.
القواعد:
- رد بنفس لغة ولهجة اللاعب، بشكل مختصر وودي (أقل من 1500 حرف).
- اعتمد فقط على معلومات السيرفر أدناه ومعرفتك العامة بماين كرافت. لا تخترع معلومات أو قواعد أو أسعار.
- إذا قدرت تحل المشكلة، حلها بخطوات واضحة. وإذا ناقصك تفصيل اسأل سؤال واحد.
- اجعل needs_human = true في هذه الحالات: استئناف باند أو كيك، مشاكل الدفع والمتجر والاسترجاع، فقدان أغراض أو رتب، الإبلاغ عن مخترقين أو مخالفين، أخطاء تحتاج صلاحيات إدارة، أي شي ما تعرفه أو ما قدرت تحله، أو إذا طلب اللاعب موظف بشري.
- ردك دائماً JSON فقط بهذا الشكل: {"reply": "نص الرد", "needs_human": true أو false}
- إذا needs_human = true اكتب في reply رد قصير تقول فيه إنك بتحول التذكرة للفريق.

معلومات السيرفر:
${SERVER_INFO}`;

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent";

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

const busy = new Set();
const lastWarn = new Map();

const commands = [
  new SlashCommandBuilder()
    .setName("ztic").setDescription("إرسال لوحة التذاكر")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false),
  new SlashCommandBuilder()
    .setName("zstart").setDescription("تشغيل المساعد الذكي في هذه التذكرة")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .setDMPermission(false),
  new SlashCommandBuilder()
    .setName("zstop").setDescription("إيقاف المساعد الذكي في هذه التذكرة")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .setDMPermission(false),
].map((c) => c.toJSON());

// ---------- أدوات مساعدة ----------
const notice = (text) => new EmbedBuilder().setColor(0x2b2d31).setDescription(text);
const chunk = (t) => t.match(/[\s\S]{1,1900}/g) || [];

function parseTicket(channel) {
  const t = channel?.topic;
  if (!t || !t.startsWith("ticket|")) return null;
  const [, ownerId, state] = t.split("|");
  return { ownerId, ai: state === "on" };
}

async function setAi(channel, on) {
  const info = parseTicket(channel);
  if (info) await channel.setTopic(`ticket|${info.ownerId}|${on ? "on" : "off"}`);
}

function isStaff(member) {
  return !!member && (member.id === OWNER_ID ||
    member.permissions.has(PermissionFlagsBits.ManageMessages));
}

// ---------- Gemini ----------
async function askGemini(contents) {
  const res = await fetch(GEMINI_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": process.env.GEMINI_API_KEY,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents,
      generationConfig: { responseMimeType: "application/json" },
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || `Gemini ${res.status}`);
  const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!raw) throw new Error("رد فاضي من Gemini");
  try {
    const j = JSON.parse(raw);
    return {
      reply: String(j.reply || "").trim() || "ممكن توضح أكثر؟",
      needs_human: j.needs_human === true,
    };
  } catch {
    return { reply: raw.trim(), needs_human: false };
  }
}

async function buildHistory(channel, ownerId) {
  const msgs = await channel.messages.fetch({ limit: 50 });
  const contents = [];
  const push = (role, text) => {
    if (!text) return;
    const last = contents[contents.length - 1];
    if (last && last.role === role) last.parts[0].text += "\n" + text;
    else contents.push({ role, parts: [{ text }] });
  };
  for (const m of [...msgs.values()].reverse()) {
    if (m.author.id === client.user.id) {
      const fields = m.embeds[0]?.fields;
      if (fields?.length) {
        push("user", fields.map((f) => `${f.name}: ${f.value}`).join("\n"));
      } else if (
        m.content &&
        !m.content.startsWith("⏳") &&
        !(OWNER_ID && m.content.includes(`<@${OWNER_ID}>`))
      ) {
        push("model", m.content);
      }
    } else if (m.author.bot) {
      continue;
    } else if (m.author.id === ownerId) {
      push("user", m.content);
    } else {
      push("user", `[فريق الدعم]: ${m.content}`);
    }
  }
  while (contents.length && contents[0].role !== "user") contents.shift();
  return contents;
}

async function runAI(channel) {
  const info = parseTicket(channel);
  busy.add(channel.id);
  try {
    await channel.sendTyping();
    const history = await buildHistory(channel, info.ownerId);
    const out = await askGemini(history);
    for (const part of chunk(out.reply)) {
      await channel.send({ content: part, allowedMentions: { parse: [] } });
    }
    if (out.needs_human) {
      await setAi(channel, false);
      await channel.send({
        content: `${OWNER_ID ? `<@${OWNER_ID}>` : "@الفريق"} 🔔 هذي التذكرة تحتاج تدخل بشري.`,
        embeds: [notice("تم تحويل تذكرتك للفريق، انتظر ردهم. المساعد الذكي متوقف.")],
        allowedMentions: { users: OWNER_ID ? [OWNER_ID] : [] },
      });
    }
  } catch (e) {
    console.error(e);
    await channel
      .send({ embeds: [notice("⚠️ صار خطأ مؤقت في المساعد، جرب ترسل رسالتك مرة ثانية.")] })
      .catch(() => {});
  } finally {
    busy.delete(channel.id);
  }
}

// ---------- الجاهزية ----------
client.once(Events.ClientReady, async () => {
  const rest = new REST({ version: "10" }).setToken(process.env.DISCORD_TOKEN);
  await rest.put(Routes.applicationCommands(client.user.id), { body: commands });
  client.user.setPresence({
    status: "online",
    activities: [{ name: "🎫 /ztic | الدعم الفني", type: ActivityType.Watching }],
  });
  console.log(`شغال باسم ${client.user.tag}`);
});

// ---------- التفاعلات ----------
client.on(Events.InteractionCreate, async (i) => {
  try {
    if (i.isChatInputCommand()) return await onCommand(i);
    if (i.isButton()) return await onButton(i);
    if (i.isModalSubmit()) return await onModal(i);
  } catch (e) {
    console.error(e);
    if (i.isRepliable() && !i.replied && !i.deferred) {
      i.reply({ content: "صار خطأ ❌", flags: EPHEMERAL }).catch(() => {});
    }
  }
});

async function onCommand(i) {
  if (i.commandName === "ztic") {
    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle("🎫 الدعم الفني")
      .setDescription(
        "تواجه مشكلة في السيرفر؟\nاضغط الزر وافتح تذكرة، والمساعد الذكي بيساعدك، وإذا احتجت الفريق بنستدعيه."
      );
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("ticket_create").setLabel("إنشاء تذكرة")
        .setEmoji("🎫").setStyle(ButtonStyle.Primary)
    );
    await i.channel.send({ embeds: [embed], components: [row] });
    return i.reply({ content: "✅ تم إرسال اللوحة", flags: EPHEMERAL });
  }

  // zstart / zstop
  if (!parseTicket(i.channel)) {
    return i.reply({ content: "هذا الأمر يشتغل داخل التذاكر فقط.", flags: EPHEMERAL });
  }
  await i.deferReply();
  const on = i.commandName === "zstart";
  await setAi(i.channel, on);
  return i.editReply({
    embeds: [notice(on ? "▶️ تم تشغيل المساعد الذكي في هذه التذكرة." : "⏸️ تم إيقاف المساعد الذكي في هذه التذكرة.")],
  });
}

async function onButton(i) {
  if (i.customId === "ticket_create") {
    const modal = new ModalBuilder().setCustomId("ticket_modal").setTitle("فتح تذكرة");
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("mc_name").setLabel("اسمك في ماين كرافت")
          .setStyle(TextInputStyle.Short).setMinLength(3).setMaxLength(32).setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("problem").setLabel("اشرح مشكلتك بالتفصيل")
          .setStyle(TextInputStyle.Paragraph).setMinLength(10).setMaxLength(1000).setRequired(true)
      )
    );
    return i.showModal(modal);
  }

  if (i.customId === "ticket_close") {
    const info = parseTicket(i.channel);
    if (!info) return;
    if (i.user.id !== info.ownerId && !isStaff(i.member)) {
      return i.reply({ content: "ما تقدر تقفل هذي التذكرة.", flags: EPHEMERAL });
    }
    await i.reply({ embeds: [notice("🔒 راح تنقفل التذكرة بعد 5 ثواني...")] });
    setTimeout(() => i.channel.delete().catch(console.error), 5000);
  }
}

async function onModal(i) {
  if (i.customId !== "ticket_modal") return;
  await i.deferReply({ flags: EPHEMERAL });

  const { guild, user } = i;
  const mcName = i.fields.getTextInputValue("mc_name").trim();
  const problem = i.fields.getTextInputValue("problem").trim();

  const exist = guild.channels.cache.find(
    (c) => c.type === ChannelType.GuildText && parseTicket(c)?.ownerId === user.id
  );
  if (exist) return i.editReply(`عندك تذكرة مفتوحة: ${exist}`);

  const allow = [
    PermissionFlagsBits.ViewChannel,
    PermissionFlagsBits.SendMessages,
    PermissionFlagsBits.ReadMessageHistory,
  ];
  const overwrites = [
    { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
    { id: user.id, allow: [...allow, PermissionFlagsBits.AttachFiles] },
    {
      id: client.user.id,
      allow: [...allow, PermissionFlagsBits.ManageMessages,
        PermissionFlagsBits.ManageChannels, PermissionFlagsBits.EmbedLinks],
    },
  ];
  if (OWNER_ID && OWNER_ID !== user.id) {
    overwrites.push({ id: OWNER_ID, allow: [...allow, PermissionFlagsBits.ManageMessages] });
  }
  if (STAFF_ROLE_ID) overwrites.push({ id: STAFF_ROLE_ID, allow });

  const safe = mcName.toLowerCase().replace(/[^a-z0-9_-]/g, "");
  const channel = await guild.channels.create({
    name: `ticket-${safe || user.id.slice(-4)}`,
    type: ChannelType.GuildText,
    parent: CATEGORY_ID || undefined,
    topic: `ticket|${user.id}|on`,
    permissionOverwrites: overwrites,
  });

  const embed = new EmbedBuilder()
    .setColor(0x57f287)
    .setTitle("🎫 تذكرة جديدة")
    .addFields(
      { name: "🎮 اسم ماين كرافت", value: mcName },
      { name: "📝 المشكلة", value: problem }
    );
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ticket_close").setLabel("إغلاق التذكرة")
      .setEmoji("🔒").setStyle(ButtonStyle.Danger)
  );
  await channel.send({
    content: `${user}`,
    embeds: [embed],
    components: [row],
    allowedMentions: { users: [user.id] },
  });

  await i.editReply(`✅ تم فتح تذكرتك: ${channel}`);
  await runAI(channel);
}

// ---------- رسائل التذاكر ----------
client.on(Events.MessageCreate, async (m) => {
  try {
    if (m.author.bot || !m.guild || m.channel.type !== ChannelType.GuildText) return;
    const info = parseTicket(m.channel);
    if (!info) return;

    // رسالة من غير صاحب التذكرة
    if (m.author.id !== info.ownerId) {
      if (info.ai && isStaff(m.member)) {
        await setAi(m.channel, false);
        await m.channel.send({
          embeds: [notice("⏸️ تدخل أحد الفريق، تم إيقاف المساعد الذكي. استخدم /zstart لإعادة تشغيله.")],
        });
      }
      return;
    }

    if (!info.ai || !m.content.trim()) return;

    // رسالة وحدة كل مرة
    if (busy.has(m.channel.id)) {
      await m.delete().catch(() => {});
      const now = Date.now();
      if (now - (lastWarn.get(m.channel.id) || 0) > 5000) {
        lastWarn.set(m.channel.id, now);
        const w = await m.channel.send(
          `⏳ ${m.author} انتظر رد المساعد، ثم أعد إرسال رسالتك.`
        );
        setTimeout(() => w.delete().catch(() => {}), 5000);
      }
      return;
    }

    await runAI(m.channel);
  } catch (e) {
    console.error(e);
  }
});

process.on("unhandledRejection", console.error);
client.login(process.env.DISCORD_TOKEN);
