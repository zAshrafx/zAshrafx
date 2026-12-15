from dotenv import load_dotenv
load_dotenv()

import os
import aiohttp
import discord
from discord import app_commands

intents = discord.Intents.default()
intents.members = True
client = discord.Client(intents=intents)
tree = app_commands.CommandTree(client)

GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent"

@client.event
async def on_ready():
    await tree.sync()
    print(f"شغال باسم {client.user}")

@client.event
async def on_member_join(member: discord.Member):
    channel = member.guild.system_channel
    if channel:
        await channel.send(f"حياك الله {member.mention} في {member.guild.name} 👋")

@tree.command(name="ping", description="يختبر سرعة البوت")
async def ping(interaction: discord.Interaction):
    await interaction.response.send_message(f"🏓 {round(client.latency * 1000)}ms")

@tree.command(name="clear", description="يمسح عدد من الرسائل")
@app_commands.describe(amount="عدد الرسائل (1-100)")
@app_commands.checks.has_permissions(manage_messages=True)
async def clear(interaction: discord.Interaction, amount: app_commands.Range[int, 1, 100]):
    await interaction.response.defer(ephemeral=True)
    deleted = await interaction.channel.purge(limit=amount)
    await interaction.followup.send(f"تم مسح {len(deleted)} رسالة ✅", ephemeral=True)

@tree.command(name="ask", description="اسأل الذكاء الاصطناعي")
@app_commands.describe(question="سؤالك")
async def ask(interaction: discord.Interaction, question: str):
    await interaction.response.defer()
    try:
        async with aiohttp.ClientSession() as session:
            async with session.post(
                GEMINI_URL,
                headers={"x-goog-api-key": os.environ["GEMINI_API_KEY"]},
                json={"contents": [{"parts": [{"text": question}]}]},
            ) as resp:
                data = await resp.json()
        text = data["candidates"][0]["content"]["parts"][0]["text"]
        await interaction.followup.send(text[:2000])
    except Exception as e:
        print(e)
        await interaction.followup.send("صار خطأ، جرب مرة ثانية ❌")

client.run(os.environ["DISCORD_TOKEN"])
