require("dotenv").config();
const {
  Client,
  Events,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
} = require("discord.js");

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent";

const commands = [
  new SlashCommandBuilder()
    .setName("ask")
    .setDescription("اسأل الذكاء الاصطناعي")
    .addStringOption((o) =>
      o.setName("question").setDescription("سؤالك").setRequired(true)
    ),
].map((c) => c.toJSON());

client.once(Events.ClientReady, async () => {
  const rest = new REST({ version: "10" }).setToken(process.env.DISCORD_TOKEN);
  await rest.put(Routes.applicationCommands(client.user.id), { body: commands });
  console.log(`شغال باسم ${client.user.tag}`);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand() || interaction.commandName !== "ask") return;

  await interaction.deferReply();
  try {
    const question = interaction.options.getString("question");
    const res = await fetch(GEMINI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY,
      },
      body: JSON.stringify({ contents: [{ parts: [{ text: question }] }] }),
    });
    const data = await res.json();
    const text = data.candidates[0].content.parts[0].text;
    await interaction.editReply(text.slice(0, 2000));
  } catch (e) {
    console.error(e);
    await interaction.editReply("صار خطأ، جرب مرة ثانية ❌");
  }
});

client.login(process.env.DISCORD_TOKEN);
