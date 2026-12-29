// بنك ravs: يشتغل في روم واحد (/zbank) بكلام عادي بدون أوامر
const { Events, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require("discord.js");
const { ITEMS } = require("./shop");
const crypto = require("crypto");
const points = require("./minigames");

const EPH = MessageFlags.Ephemeral;
const digits = (t) => String(t).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
const emb = (title, desc) => new EmbedBuilder().setColor(0xb91c1c).setTitle(title).setDescription(desc);
const say = (m, content) => m.reply({ content, allowedMentions: { parse: [], repliedUser: false } });
const pending = new Map(); // معرف العملية -> { userId, run }
let seq = 0;
let ask = null;

const SYSTEM = `أنت محلل أوامر لبنك ديسكورد. حول رسالة العضو إلى JSON فقط بدون أي كلام:
{"action":"balance|top|shop|transfer|buy|mine|none","amount":رقم أو null,"to":"اسم المستلم أو null","item":"id أو null"}
- balance: يسأل عن رصيده. top: ترتيب الأغنى. shop: يبي الأسعار أو المتجر.
- transfer: يحول ravs لشخص. buy: يبي يشتري غرض. mine: يسأل عن مشترياته أو أكواده.
- إذا ما هو طلب واضح (سوالف، سؤال، نفي) خله none. لا تخمن مبلغ أو اسم ما انذكر.
الأغراض: ${ITEMS.map((i) => `${i.id} = ${i.name}`).join("، ")}`;

async function understand(text) {
  const t = text.replace(/[أإآ]/g, "ا").trim();
  if (/^(فلوسي|رصيدي|كم فلوسي|كم رصيدي|كم عندي)[؟?]?$/.test(t)) return { action: "balance" };
  if (/^(توب|توب فلوس|توب الفلوس|الاغنى|المتصدرين)$/.test(t)) return { action: "top" };
  if (/^(المتجر|متجر|الاسعار)$/.test(t)) return { action: "shop" };
  if (/^(مشترياتي|اكوادي)$/.test(t)) return { action: "mine" };
  const out = await ask("inquiry", [{ role: "user", parts: [{ text: text.slice(0, 300) }] }],
    { system: SYSTEM, plain: true, temperature: 0.1, maxTokens: 200 });
  return JSON.parse(out.reply.match(/\{[\s\S]*\}/)[0]);
}

const newId = () => `${++seq}-${Date.now()}`;
const btn = (customId, label, style) => new ButtonBuilder().setCustomId(customId).setLabel(label).setStyle(style);
const confirmRow = (id) => new ActionRowBuilder().addComponents(
  btn(`bank:ok:${id}`, "تأكيد", ButtonStyle.Success), btn(`bank:no:${id}`, "إلغاء", ButtonStyle.Secondary));
function remember(data) {
  const id = newId();
  pending.set(id, data);
  setTimeout(() => pending.delete(id), 120_000).unref?.();
  return id;
}

function confirm(m, text, run) {
  const id = remember({ userId: m.author.id, run });
  return m.reply({ content: text, components: [confirmRow(id)], allowedMentions: { parse: [], repliedUser: false } });
}

async function privately(m, open) {
  const id = remember({ userId: m.author.id, open });
  const sent = await m.reply({
    content: "🔒 اضغط الزر، وما يشوف التفاصيل غيرك.",
    components: [new ActionRowBuilder().addComponents(btn(`bank:open:${id}`, "فتح", ButtonStyle.Primary))],
    allowedMentions: { repliedUser: false },
  });
  setTimeout(() => sent.delete().catch(() => {}), 120_000).unref?.();
}

// مثال: U64IB-UJFC5-JX65HV
function newCode() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  const part = (n) => Array.from({ length: n }, () => chars[crypto.randomInt(chars.length)]).join("");
  let code;
  do code = `${part(5)}-${part(5)}-${part(6)}`; while (points.findCode(code));
  return code;
}

const when = (ms) => `<t:${Math.floor(ms / 1000)}:f>`;
const buyLine = (b) => `**${b.item}** — ${b.price} ravs — ${when(b.at)}\n\`${b.code}\` ${b.usedAt ? "❌ مستعمل" : "✅ ما استعمل"}`;
function pages(lines, empty) { // حد ديسكورد 2000 حرف للرسالة
  const out = [];
  for (const l of lines.length ? lines : [empty]) {
    if (out.length && out[out.length - 1].length + l.length < 1900) out[out.length - 1] += "\n\n" + l;
    else out.push(l);
  }
  return out;
}
async function sendPrivate(i, parts) {
  await i.reply({ content: parts[0], flags: EPH, allowedMentions: { parse: [] } });
  for (const p of parts.slice(1)) await i.followUp({ content: p, flags: EPH, allowedMentions: { parse: [] } });
}

async function findTarget(m, name) {
  const mentioned = m.mentions.users.first();
  if (mentioned) return mentioned;
  if (!name) return null;
  const found = await m.guild.members.search({ query: String(name).slice(0, 32), limit: 5 });
  const list = [...found.values()].filter((x) => !x.user.bot && x.id !== m.author.id);
  return list.length === 1 ? list[0].user : null;
}

function buy(userId, item) {
  const done = points.purchase(userId, item, newCode());
  if (!done) return `رصيدك ما يكفي. السعر ${item.price} ravs وعندك ${points.getPts(userId)}.`;
  return `✅ اشتريت **${item.name}**\nكودك: \`${done.code}\`\nافتح تكت **استرداد مكافأة الكود** واكتب اسمك في اللعبة والكود. لا تعطي الكود أحد.\nتقدر تشوفه بعدين إذا كتبت: مشترياتي`;
}

async function handle(m) {
  if (await ownerCommand(m)) return;
  // المبرمج يضيف لنفسه ravs (بالآيدي فقط، بدون ذكاء اصطناعي)
  const give = digits(m.content.trim()).match(/^(?:اعطني|اعطيني|عطني|أعطني|أعطيني)\s+(?:(?:فلوس|ravs)\s+)?(\d{1,9})(?:\s+(?:فلوس|ravs))?$/i);
  if (give && isDev(m.author.id)) {
    const total = points.addPts(m.author.id, Number(give[1]));
    points.flush();
    return say(m, `✅ أضفت لك **${give[1]}** ravs. رصيدك ${total}`);
  }
  const r = await understand(m.content);

  if (r.action === "balance") return say(m, `💰 رصيدك **${points.getPts(m.author.id)}** ravs`);

  if (r.action === "top") {
    const list = points.top(10);
    return m.reply({ embeds: [emb("🏆 توب الفلوس", list.map(([id, v], i) => `**${i + 1}.** <@${id}> — ${v} ravs`).join("\n") || "ما أحد عنده ravs للحين.")], allowedMentions: { parse: [], repliedUser: false } });
  }

  if (r.action === "shop") {
    return m.reply({ embeds: [emb("🛒 متجر البنك", ITEMS.map((i) => `${i.name} — **${i.price}** ravs`).join("\n") + "\n\nللشراء اكتب مثلًا: ابي مفتاح جولد")], allowedMentions: { repliedUser: false } });
  }

  if (r.action === "mine") {
    return privately(m, (i) => sendPrivate(i, pages(points.getBuys(m.author.id).map(buyLine), "ما اشتريت شي للحين.")));
  }

  if (r.action === "transfer") {
    const amount = Number(r.amount);
    const written = digits(m.content.replace(/<@!?\d+>/g, "")).match(/\d+/g) || [];
    if (!Number.isSafeInteger(amount) || amount < 1 || !written.includes(String(amount))) return say(m, "اكتب المبلغ بالأرقام، مثل: حول 50 لـ @محمد");
    const to = await findTarget(m, r.to);
    if (!to || to.bot || to.id === m.author.id) return say(m, "ما عرفت المستلم بالضبط، منشنه: حول 50 لـ @الشخص");
    return confirm(m, `تحول **${amount}** ravs إلى <@${to.id}>؟`, async () => {
      if (points.getPts(m.author.id) < amount) return `رصيدك ما يكفي (عندك ${points.getPts(m.author.id)}).`;
      points.addPts(m.author.id, -amount);
      points.addPts(to.id, amount);
      points.flush();
      return `✅ تم تحويل **${amount}** ravs إلى <@${to.id}>`;
    });
  }

  if (r.action === "buy") {
    const item = ITEMS.find((i) => i.id === r.item);
    if (!item) return say(m, "وش تبي تشتري بالضبط؟ اكتب: المتجر");
    return privately(m, (i) => {
      const id = remember({ userId: m.author.id, run: () => buy(m.author.id, item) });
      return i.reply({ content: `تشتري **${item.name}** بـ **${item.price}** ravs؟`, components: [confirmRow(id)], flags: EPH });
    });
  }
}

// ---------- استرداد الكود من التذكرة ----------
function checkCode(raw, userId) {
  const found = points.findCode(String(raw).trim().toUpperCase());
  if (!found) return { error: "❌ الكود غير موجود، تأكد من كتابته." };
  if (found.buy.usedAt) return { error: "❌ هذا الكود مستعمل من قبل." };
  if (!found.buy.gift && found.userId !== userId) return { error: "❌ هذا الكود مو لك." };
  return { buy: found.buy };
}
function redeem(raw, userId) { // فحص وتعليم مستعمل بدون await بينهم
  const r = checkCode(raw, userId);
  if (r.buy) { r.buy.usedAt = Date.now(); r.buy.usedBy = userId; points.flush(); }
  return r;
}

// ---------- أوامر صاحب البوت (كتابة في روم البنك) ----------
const ITEM_WORDS = [
  ["amethyst_pickaxe", /pickaxe|بيكاكس|بكاكس/i], ["amethyst_axe", /axe|فاس|فأس/i], ["amethyst_shovel", /shovel|مجرف/i],
  ["key_common", /common|كومن|كومند|كومان/i], ["key_gold", /gold|جولد|قولد/i], ["key_crimson", /crimson|كرايسون|كريمسون|كرمسون/i],
  ["key_prime", /prime|برايم/i], ["key_amethyst", /amethyst|اميثست|أميثست|ايثمك/i],
];
async function ownerCommand(m) {
  const text = digits(m.content.trim());
  const code = text.match(/^(?:اعطني|اعطيني|عطني|أعطني|أعطيني)\s+كود\s+(.+)$/);
  const money = text.match(/^(اسحب|خلي\s+(?:ال)?فلوس)(?:\s+(.*))?$/);
  if (!code && !money) return false;
  if (!isDev(m.author.id)) { await say(m, "هذا الأمر لصاحب البوت فقط."); return true; }

  if (code) {
    const wanted = code[1].trim().slice(0, 80);
    const id = ITEM_WORDS.find(([, re]) => re.test(wanted))?.[0];
    const name = ITEMS.find((i) => i.id === id)?.name || wanted;
    let made = null; // ينشأ مرة وحدة حتى لو انضغط الزر أكثر من مرة
    await privately(m, (i) => {
      made ||= points.gift(m.author.id, name, newCode());
      return sendPrivate(i, [`🎁 كود **${made.item}**\n\`${made.code}\``]);
    });
    return true;
  }

  const rest = money[2] || "";
  const words = rest.replace(/<@!?\d+>/g, " ").trim().split(/\s+/).filter(Boolean);
  const amount = /^\d{1,9}$/.test(words[words.length - 1] || "") ? Number(words.pop()) : null;
  const name = words.filter((w) => w !== "من").join(" ");
  const userId = rest.match(/<@!?(\d+)>/)?.[1] || (await findTarget(m, name))?.id;
  if (amount === null || !userId) { await say(m, "اكتبها كذا: اسحب @اللاعب 100 ، أو: خلي فلوس @اللاعب 500"); return true; }
  const before = points.getPts(userId);
  const take = money[1] === "اسحب";
  const after = points.addPts(userId, take ? -amount : amount - before);
  points.flush();
  await say(m, take ? `✅ سحبت **${before - after}** ravs من <@${userId}>. رصيده الآن **${after}**` : `✅ صار رصيد <@${userId}> **${after}** ravs (كان ${before})`);
  return true;
}

// ---------- أوامر الإدارة: /ztest /zuse /zbinfo ----------
async function adminCommand(i) {
  const code = () => i.options.getString("code", true).trim().toUpperCase();
  if (i.commandName === "zbinfo") {
    const u = i.options.getUser("player", true);
    const head = `👤 <@${u.id}>\n💰 الرصيد: **${points.getPts(u.id)}** ravs`;
    return sendPrivate(i, pages([head, ...points.getBuys(u.id).map(buyLine)], head));
  }
  const found = points.findCode(code());
  if (!found) return sendPrivate(i, ["❌ الكود غير موجود."]);
  const { userId, buy: b } = found;
  const info = `الغرض: **${b.item}**\nاللاعب: <@${userId}>\nالسعر: ${b.price} ravs\nتاريخ الشراء: ${when(b.at)}`;
  if (b.usedAt) return sendPrivate(i, [`❌ الكود **مستعمل**\n${info}\nاستعمله: <@${b.usedBy}> ${when(b.usedAt)}`]);
  if (i.commandName === "ztest") return sendPrivate(i, [`✅ الكود صحيح وما استعمل\n${info}`]);
  b.usedAt = Date.now(); b.usedBy = i.user.id; points.flush();
  return sendPrivate(i, [`✅ صار الكود مستعمل، سلّم الغرض الحين\n${info}`]);
}

const last = new Map();
let isDev = () => false;
function init(client, { isBankChannel, allowGuild, askAI, developerId }) {
  ask = askAI;
  isDev = (id) => !!developerId && id === developerId;
  client.on(Events.MessageCreate, async (m) => {
    try {
      if (m.author.bot || !m.guild || !m.content.trim() || !isBankChannel(m.guild.id, m.channel.id)) return;
      if (!(await allowGuild(m.guild))) return;
      if (Date.now() - (last.get(m.author.id) || 0) < 2000) return;
      last.set(m.author.id, Date.now());
      await handle(m);
    } catch (e) {
      console.error("خطأ البنك:", e.message);
      say(m, "⚠️ ما فهمت أو صار خطأ. جرب: فلوسي / توب فلوس / المتجر").catch(() => {});
    }
  });
  client.on(Events.InteractionCreate, async (i) => {
    if (!i.isButton() || !i.customId.startsWith("bank:")) return;
    try {
      const [, act, id] = i.customId.split(":");
      const p = pending.get(id);
      if (!p) return await i.reply({ content: "انتهت مهلة العملية، اطلبها من جديد.", flags: EPH });
      if (p.userId !== i.user.id) return await i.reply({ content: "هذي العملية مو لك.", flags: EPH });
      if (act === "open") return await p.open?.(i);
      if (!p.run) return;
      pending.delete(id); // قبل التنفيذ عشان ما تتكرر بضغطتين
      await i.deferUpdate();
      const text = act === "ok" ? await p.run() : "تم الإلغاء.";
      await i.editReply({ content: text, components: [], allowedMentions: { parse: [] } });
    } catch (e) {
      console.error("خطأ زر البنك:", e.message);
    }
  });
}
module.exports = { init, adminCommand, checkCode, redeem };
