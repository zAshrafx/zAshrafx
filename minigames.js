// ألعاب الشات الكاملة + نظام النقاط + المتجر + التصويت
// كل الأوامر تبدأ بـ "-" وأسماؤها عربية (عدا xo). اكتب -العاب لعرض القائمة.
const fs = require("fs");
const path = require("path");
const {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, EmbedBuilder, Events,
  MessageFlags, StringSelectMenuBuilder,
} = require("discord.js");

const EPH = MessageFlags.Ephemeral;
const COLOR = 0xb91c1c;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = (n) => Math.floor(Math.random() * n);
const pickOne = (a) => a[rnd(a.length)];
const shuffle = (a) => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = rnd(i + 1); [x[i], x[j]] = [x[j], x[i]]; } return x; };
const emb = (title, desc) => new EmbedBuilder().setColor(COLOR).setTitle(title).setDescription(desc || null);

// ---------- تطبيع النصوص ----------
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const toLatinDigits = (t) => String(t).replace(/[٠-٩]/g, (d) => AR_DIGITS.indexOf(d));
// fold: يوحّد الهمزات والتاء المربوطة ويشيل التشكيل والمسافات (للمقارنة الحرفية)
const fold = (t) => toLatinDigits(String(t || "")).toLowerCase()
  .replace(/[\u064B-\u0652\u0640]/g, "")
  .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
  .replace(/[^\p{L}\p{N}]/gu, "");
const strip = (t) => String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").trim();

// ---------- بنوك الأسئلة ----------
const FAST = [
  "سبحان الله وبحمده سبحان الله العظيم", "الوقت كالسيف إن لم تقطعه قطعك", "العلم نور والجهل ظلام",
  "من جد وجد ومن زرع حصد", "خير الكلام ما قل ودل", "الصبر مفتاح الفرج", "اللي ما يعرف الصقر يشويه",
  "القناعة كنز لا يفنى", "يد وحدة ما تصفق", "الوقاية خير من العلاج", "في التأني السلامة وفي العجلة الندامة",
  "الصديق وقت الضيق", "ما كل ما يتمنى المرء يدركه", "أسرع واحد يكتب هذي الجملة يفوز", "ماينكرافت لعبة بناء وبقاء ممتعة",
  "الجمعة يوم مبارك وفيه ساعة استجابة", "القهوة العربية تجمع الأحبة", "نحن نلعب ونتحدى ونفوز", "كل يوم فرصة جديدة للنجاح",
  "الابتسامة صدقة والكلمة الطيبة صدقة",
];
const WORDS = [
  "مدرسة", "سيارة", "مكتبة", "طيارة", "حاسوب", "شجرة", "نافذة", "مستشفى", "صحراء", "كتاب", "مفتاح", "ساعة",
  "حديقة", "طاولة", "دفتر", "جوال", "قهوة", "سماء", "جبل", "بحر", "عصفور", "فراشة", "برتقال", "تفاحة", "ملعب", "مطار",
  "سفينة", "نجمة", "قمر", "ماينكرافت", "سيف", "درع", "منجم", "قلعة", "كنز", "تنين",
];
const PLURALS = [
  ["كتاب", "كتب"], ["قلم", "اقلام"], ["شجرة", "اشجار"], ["ولد", "اولاد"], ["بيت", "بيوت"], ["رجل", "رجال"],
  ["طفل", "اطفال"], ["مدينة", "مدن"], ["نهر", "انهار"], ["نجم", "نجوم"], ["قلب", "قلوب"], ["بحر", "بحار"],
  ["جبل", "جبال"], ["باب", "ابواب"], ["سيف", "سيوف"], ["طائر", "طيور"], ["ملك", "ملوك"], ["صديق", "اصدقاء"],
  ["معلم", "معلمون"], ["مدرسة", "مدارس"], ["يوم", "ايام"], ["شهر", "شهور"], ["عين", "عيون"], ["يد", "ايدي"],
  ["سوق", "اسواق"], ["غرفة", "غرف"], ["دولة", "دول"], ["حقل", "حقول"],
];
const CAPITALS = [
  ["السعودية", ["الرياض"]], ["الإمارات", ["ابوظبي", "ابو ظبي"]], ["الكويت", ["الكويت", "مدينة الكويت"]],
  ["قطر", ["الدوحة", "الدوحه"]], ["البحرين", ["المنامة", "المنامه"]], ["عمان", ["مسقط"]], ["اليمن", ["صنعاء"]],
  ["العراق", ["بغداد"]], ["سوريا", ["دمشق"]], ["لبنان", ["بيروت"]], ["الأردن", ["عمان"]], ["فلسطين", ["القدس"]],
  ["مصر", ["القاهرة", "القاهره"]], ["السودان", ["الخرطوم"]], ["ليبيا", ["طرابلس"]], ["تونس", ["تونس"]],
  ["الجزائر", ["الجزائر"]], ["المغرب", ["الرباط"]], ["تركيا", ["انقرة", "أنقرة"]], ["إيران", ["طهران"]],
  ["باكستان", ["اسلام اباد", "إسلام آباد"]], ["الهند", ["دلهي", "نيودلهي", "نيو دلهي"]], ["الصين", ["بكين"]],
  ["اليابان", ["طوكيو"]], ["كوريا الجنوبية", ["سيول"]], ["روسيا", ["موسكو"]], ["ألمانيا", ["برلين"]],
  ["فرنسا", ["باريس"]], ["إيطاليا", ["روما"]], ["إسبانيا", ["مدريد"]], ["بريطانيا", ["لندن"]],
  ["أمريكا", ["واشنطن"]], ["كندا", ["اوتاوا", "أوتاوا"]], ["البرازيل", ["برازيليا"]], ["الأرجنتين", ["بوينس ايرس", "بوينس آيرس"]],
  ["أستراليا", ["كانبيرا"]], ["اليونان", ["اثينا", "أثينا"]], ["السويد", ["ستوكهولم"]], ["النرويج", ["اوسلو", "أوسلو"]],
  ["هولندا", ["امستردام", "أمستردام"]], ["البرتغال", ["لشبونة"]], ["إندونيسيا", ["جاكرتا"]], ["ماليزيا", ["كوالالمبور"]],
  ["كينيا", ["نيروبي"]], ["إثيوبيا", ["اديس ابابا", "أديس أبابا"]],
];
const EMOJI_OBJECTS = [
  ["🍎", ["تفاحة", "تفاح"]], ["🚗", ["سيارة", "سياره"]], ["⚽", ["كرة", "كره", "كرة قدم", "كره قدم"]], ["📱", ["جوال", "هاتف", "موبايل", "تلفون"]],
  ["⌚", ["ساعة", "ساعه"]], ["🔑", ["مفتاح"]], ["📚", ["كتب", "كتاب"]], ["✏️", ["قلم"]], ["💡", ["لمبة", "مصباح", "لمبه"]],
  ["🎧", ["سماعة", "سماعات", "سماعه"]], ["☂️", ["مظلة", "شمسية", "مظله", "شمسيه"]], ["🚪", ["باب"]], ["🪑", ["كرسي"]],
  ["🛏️", ["سرير"]], ["🍕", ["بيتزا"]], ["🍔", ["برجر", "همبرغر", "همبرجر"]], ["☕", ["قهوة", "قهوه", "فنجان"]], ["🎂", ["كيك", "كعكة", "كعكه", "تورتة", "تورته"]],
  ["💎", ["الماس", "ماس", "جوهرة", "جوهره"]], ["⚔️", ["سيف", "سيوف"]], ["🏹", ["قوس", "سهم", "قوس وسهم"]], ["🔥", ["نار", "حريق"]],
  ["🌙", ["قمر", "هلال"]], ["⭐", ["نجمة", "نجمه", "نجم"]], ["🎮", ["يد تحكم", "جويستك", "قيمبد", "جهاز العاب", "يدة"]], ["💻", ["لابتوب", "حاسوب", "كمبيوتر"]],
  ["📷", ["كاميرا", "كاميره"]], ["🔔", ["جرس"]], ["🧭", ["بوصلة", "بوصله"]], ["⛏️", ["معول", "فأس", "بيكاكس", "معول ماينكرافت"]],
];
const EMOJI_ANIMALS = [
  ["🐪", ["جمل", "ناقة", "ناقه"]], ["🐎", ["حصان", "فرس"]], ["🦁", ["اسد", "أسد"]], ["🐅", ["نمر"]], ["🐘", ["فيل"]], ["🦒", ["زرافة", "زرافه"]],
  ["🐒", ["قرد"]], ["🐺", ["ذئب"]], ["🦊", ["ثعلب"]], ["🐻", ["دب"]], ["🐼", ["باندا"]], ["🐧", ["بطريق"]], ["🦅", ["نسر", "عقاب"]],
  ["🦉", ["بومة", "بومه"]], ["🐍", ["ثعبان", "افعى", "أفعى"]], ["🐢", ["سلحفاة", "سلحفاه"]], ["🐊", ["تمساح"]], ["🐬", ["دولفين"]],
  ["🦈", ["قرش"]], ["🐙", ["اخطبوط", "أخطبوط"]], ["🦀", ["سلطعون", "قبقب", "كابوريا"]], ["🐝", ["نحلة", "نحله"]], ["🦋", ["فراشة", "فراشه"]],
  ["🐑", ["خروف", "غنم", "نعجة"]], ["🐄", ["بقرة", "بقره"]], ["🐓", ["ديك", "دجاجة", "دجاج"]], ["🐇", ["ارنب", "أرنب"]], ["🐈", ["قطة", "قط", "قطه", "بسة", "بزونة"]],
  ["🐕", ["كلب"]], ["🦓", ["حمار وحشي", "حمار الوحش"]], ["🦏", ["وحيد القرن"]], ["🦘", ["كنغر"]],
];
const COMPANIES = [
  ["شركة أمريكية تصنع الآيفون والماك", ["ابل", "آبل", "apple"]], ["شركة تصنع هواتف جالكسي والتلفزيونات الكورية", ["سامسونج", "سامسونغ", "samsung"]],
  ["أكبر محرك بحث في العالم", ["جوجل", "قوقل", "google"]], ["شركة تصنع نظام ويندوز", ["مايكروسوفت", "microsoft"]],
  ["شركة تصنع بلايستيشن", ["سوني", "sony"]], ["شركة تصنع الإكسبوكس مع ويندوز", ["مايكروسوفت", "microsoft"]],
  ["شركة تصنع سوبر ماريو وسويتش", ["نينتندو", "nintendo"]], ["أكبر متجر إلكتروني وأسسه جيف بيزوس", ["امازون", "أمازون", "amazon"]],
  ["شركة تصنع سيارات تسلا الكهربائية ويملكها إيلون ماسك", ["تسلا", "tesla"]], ["شركة سيارات يابانية شعارها ثلاث بيضاويات", ["تويوتا", "toyota"]],
  ["شركة وجبات سريعة شعارها M ذهبية", ["ماكدونالدز", "ماك", "mcdonalds", "mcdonald's"]], ["شركة مشروبات غازية حمراء مشهورة", ["كوكاكولا", "كوكا كولا", "coca cola", "cocacola"]],
  ["شركة رياضية شعارها صح (✔)", ["نايكي", "nike"]], ["شركة رياضية ألمانية شعارها ثلاث خطوط", ["اديداس", "أديداس", "adidas"]],
  ["منصة مقاطع فيديو شعارها أحمر وتابعة لجوجل", ["يوتيوب", "youtube"]], ["تطبيق رسائل أخضر مشهور", ["واتساب", "واتس اب", "whatsapp"]],
  ["تطبيق شعاره شبح أصفر للصور", ["سناب شات", "سناب", "snapchat", "snap"]], ["منصة العصفور الأزرق قبل ما تتغير", ["تويتر", "twitter"]],
  ["شركة تصنع هواتف هواوي", ["هواوي", "huawei"]], ["شركة ترفيه تصنع أفلام الرسوم المتحركة وشعارها قلعة", ["ديزني", "disney"]],
  ["شركة تبث مسلسلات وأفلام باشتراك شعارها N حمراء", ["نتفليكس", "netflix"]], ["شركة تصنع شرائح معالجات إنتل وAMD منافستها وهي أخضر", ["انفيديا", "إنفيديا", "nvidia"]],
  ["شركة تطبيق ديسكورد للألعاب والمحادثات صوتية ", ["ديسكورد", "discord"]], ["المطور الأصلي للعبة ماينكرافت قبل مايكروسوفت", ["موجانج", "موجنج", "mojang"]],
];
const SPELLING = [
  ["مدرسة", "مدرسه"], ["أحمد", "احمد"], ["إسلام", "اسلام"], ["مئة", "مائه"], ["رأس", "راس"], ["مسؤول", "مسئول"],
  ["الذي", "اللذي"], ["هذا", "هاذا"], ["لكن", "لاكن"], ["ذلك", "ذالك"], ["إن شاء الله", "انشاءالله"], ["أولئك", "اولائك"],
  ["شيء", "شي"], ["قرأت", "قريت"], ["مستشفى", "مستشفي"], ["هؤلاء", "هاؤلاء"], ["ماذا", "ماذى"], ["دعاء", "دعاأ"],
  ["بدأ", "بدا"], ["يأكل", "ياكل"], ["مرتفعة", "مرتفعه"], ["الظهر", "الضهر"], ["ضيف", "ظيف"], ["ظلم", "ضلم"],
];
const TRANSLATE = [
  ["apple", ["تفاحة", "تفاح"]], ["book", ["كتاب"]], ["house", ["بيت", "منزل"]], ["water", ["ماء", "مويه", "مية"]], ["sun", ["شمس"]],
  ["moon", ["قمر"]], ["car", ["سيارة", "سياره"]], ["school", ["مدرسة", "مدرسه"]], ["friend", ["صديق", "صاحب"]], ["king", ["ملك"]],
  ["fire", ["نار"]], ["tree", ["شجرة", "شجره"]], ["sword", ["سيف"]], ["castle", ["قلعة", "قلعه"]], ["horse", ["حصان", "فرس"]],
  ["bird", ["طائر", "عصفور", "طير"]], ["night", ["ليل", "ليلة"]], ["day", ["يوم", "نهار"]], ["love", ["حب"]], ["time", ["وقت", "زمن"]],
  ["door", ["باب"]], ["window", ["نافذة", "شباك", "نافذه"]], ["milk", ["حليب", "لبن"]], ["bread", ["خبز"]], ["dog", ["كلب"]],
  ["cat", ["قطة", "قط", "قطه", "بسة"]], ["blue", ["ازرق", "أزرق"]], ["red", ["احمر", "أحمر"]], ["green", ["اخضر", "أخضر"]], ["dragon", ["تنين"]],
  ["diamond", ["الماس", "ألماس", "ماس"]], ["mountain", ["جبل"]], ["river", ["نهر"]], ["gold", ["ذهب"]], ["silver", ["فضة", "فضه"]],
];
const PICTO = [
  ["🌧️☔", ["مطر", "المطر"]], ["🕌🌙", ["رمضان", "مسجد", "المسجد"]], ["🌹🌹🌹", ["ورد", "الورد", "زهور", "ورود"]], ["🐪🏜️", ["جمل", "صحراء", "صحرا", "الصحراء"]],
  ["⛏️💎", ["تعدين", "منجم", "ماينكرافت", "الماس"]], ["🍕🍟🍔", ["اكل", "أكل", "وجبات سريعة", "وجبة"]], ["⚽🥅", ["هدف", "كرة قدم", "كره قدم", "مباراة"]],
  ["📚🎓", ["تخرج", "دراسة", "جامعة", "مدرسة"]], ["💍👰🤵", ["زواج", "عرس", "حفل زواج", "فرح"]], ["🌅🏖️", ["شاطئ", "غروب", "بحر", "البحر"]],
  ["✈️🧳", ["سفر", "رحلة", "مطار"]], ["🎂🎉🎁", ["عيد ميلاد", "ميلاد", "حفلة"]], ["🔥🏠🚒", ["حريق", "اطفاء", "إطفاء"]], ["🧊❄️⛄", ["ثلج", "شتاء", "الثلج"]],
  ["👑🏰", ["ملك", "قلعة", "قصر"]], ["🌋🔥", ["بركان"]], ["🦈🌊", ["قرش", "بحر"]], ["🎤🎶", ["غناء", "اغنية", "أغنية", "مغني"]],
];
const LETTER_BANK = {
  "ا": ["اسد", "ارنب", "امارات", "ايران", "اسبانيا", "افغانستان", "اناناس"], "ب": ["بطريق", "بقرة", "ببغاء", "بطيخ", "برتقال", "بريطانيا", "بحرين", "بلجيكا", "بطة"],
  "ت": ["تمساح", "تفاح", "تين", "تمر", "تركيا", "تونس", "تايلند"], "ج": ["جمل", "جزر", "جيبوتي", "جزائر", "جورجيا"],
  "ح": ["حصان", "حمار", "حوت", "حمامة"], "خ": ["خروف", "خيار", "خوخ"], "د": ["دجاج", "دب", "دولفين", "دراق", "دنمارك"],
  "ر": ["رمان", "روسيا", "رومانيا", "رنة"], "س": ["سمكة", "سلحفاة", "سعودية", "سوريا", "سودان", "سويسرا", "سويد", "سنجاب"],
  "ش": ["شمام", "شمبانزي"], "ع": ["عنب", "عصفور", "عقرب", "عراق", "عمان"], "ف": ["فيل", "فراشة", "فرنسا", "فلسطين", "فيتنام", "فراولة", "فنلندا"],
  "ق": ["قرد", "قطة", "قطر", "قبرص"], "ك": ["كلب", "كنغر", "كويت", "كندا", "كمثرى", "كرز", "كوبا"],
  "ل": ["ليمون", "لبنان", "ليبيا"], "م": ["موز", "مصر", "مغرب", "ماليزيا", "مكسيك", "مانجو", "منغوليا", "موريتانيا"],
  "ن": ["نمر", "نحلة", "نسر", "نرويج", "نمسا", "نيجيريا", "نيبال"], "ه": ["هدهد", "هند", "هولندا", "هنغاريا"],
  "ي": ["يمن", "يونان", "يابان", "يمامة"], "غ": ["غزال", "غراب", "غانا"], "ط": ["طاووس", "طماطم"],
  "ز": ["زرافة", "زيتون", "زنجبيل"], "ص": ["صقر", "صين", "صربيا"], "ث": ["ثعلب", "ثعبان", "ثوم"],
};
const noAl = (f) => (f.startsWith("ال") && f.length > 4 ? f.slice(2) : f);

// ---------- النقاط والمتجر (تنحفظ في data/points.json) ----------
const STORE = [
  { id: 1, name: "🔥 شارة النار", price: 300 },
  { id: 2, name: "👑 شارة التاج", price: 1000 },
  { id: 3, name: "💎 شارة الألماس", price: 2500 },
  { id: 4, name: "🐉 شارة التنين", price: 5000 },
  // لو تبي عنصر يعطي رتبة: { id: 5, name: "رتبة VIP", price: 8000, roleId: "رقم_الرتبة" }
];
let POINTS_FILE = null;
let db = {};
let saveTimer = null;
function loadDb() { try { db = JSON.parse(fs.readFileSync(POINTS_FILE, "utf8")); } catch { db = {}; } }
function saveDb() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { fs.mkdirSync(path.dirname(POINTS_FILE), { recursive: true }); fs.writeFileSync(POINTS_FILE, JSON.stringify(db)); }
    catch (e) { console.error("تعذر حفظ النقاط:", e.message); }
  }, 1500);
  saveTimer.unref?.();
}
const acct = (id) => (db[id] ||= { p: 0, items: [] });
const getPts = (id) => db[id]?.p || 0;
function addPts(id, n) { const a = acct(id); a.p = Math.max(0, a.p + n); saveDb(); return a.p; }
// ---------- دوال البنك ----------
function flush() {
  clearTimeout(saveTimer);
  fs.mkdirSync(path.dirname(POINTS_FILE), { recursive: true });
  fs.writeFileSync(POINTS_FILE + ".tmp", JSON.stringify(db));
  fs.renameSync(POINTS_FILE + ".tmp", POINTS_FILE);
}
// الخصم وحفظ الكود في خطوة وحدة. يرجع null إذا الرصيد ما يكفي
function purchase(id, item, code) {
  const a = acct(id);
  if (a.p < item.price) return null;
  const buy = { code, item: item.name, price: item.price, at: Date.now(), usedAt: 0, usedBy: "" };
  a.p -= item.price; (a.buys ||= []).push(buy); flush();
  return buy;
}
// كود هدية من صاحب البوت: بدون خصم ويقدر يسترده أي شخص
function gift(id, name, code) {
  const buy = { code, item: name, price: 0, at: Date.now(), usedAt: 0, usedBy: "", gift: true };
  (acct(id).buys ||= []).push(buy); flush();
  return buy;
}
const getBuys = (id) => db[id]?.buys || [];
function findCode(code) {
  for (const [userId, a] of Object.entries(db)) {
    const buy = a.buys?.find((b) => b.code === code);
    if (buy) return { userId, buy };
  }
  return null;
}
const top = (n) => Object.entries(db).filter(([, v]) => v.p > 0).sort((a, b) => b[1].p - a[1].p).slice(0, n).map(([id, v]) => [id, v.p]);

// ---------- حالة الألعاب ----------
const sessions = new Map(); // channelId -> جلسة لعبة
let ctx = null; // يُضبط في init
const busy = (cid) => sessions.has(cid) || !!ctx?.activeGames?.has(cid);

function endSession(cid) {
  const s = sessions.get(cid);
  if (!s) return;
  clearTimeout(s.timer);
  s.onStop?.();
  sessions.delete(cid);
}

// ---------- ألعاب نصية (أول واحد يجاوب) ----------
const eqFold = (input, answers) => { const f = fold(input); return !!f && answers.some((a) => fold(a) === f); };
const letters = (w) => [...fold(w)];

function mathQ() {
  const kind = rnd(3);
  let a, b, c, q, ans;
  if (kind === 0) { a = 10 + rnd(90); b = 10 + rnd(90); c = 2 + rnd(20); ans = a + b - c; q = `${a} + ${b} - ${c}`; }
  else if (kind === 1) { a = 2 + rnd(11); b = 2 + rnd(11); c = 1 + rnd(30); ans = a * b + c; q = `${a} × ${b} + ${c}`; }
  else { b = 2 + rnd(9); c = 2 + rnd(9); a = b * c + 5 + rnd(60); ans = a - b * c; q = `${a} - ${b} × ${c}`; }
  return { prompt: `🧮 احسب: **${q}**`, answers: [String(ans)], display: String(ans), exact: true };
}
function seqQ() {
  const t = rnd(3);
  let terms = [];
  if (t === 0) { const s = 1 + rnd(20), d = 2 + rnd(9); terms = [0, 1, 2, 3, 4].map((i) => s + d * i); }
  else if (t === 1) { const s = 1 + rnd(4), r = 2 + rnd(2); terms = [0, 1, 2, 3, 4].map((i) => s * r ** i); }
  else { const s = 1 + rnd(6); terms = [0, 1, 2, 3, 4].map((i) => (s + i) ** 2); }
  const ans = terms[4];
  return { prompt: `🔢 وش الرقم الناقص؟\n**${terms.slice(0, 4).join(" ، ")} ، ؟**`, answers: [String(ans)], display: String(ans), exact: true };
}

const TEXT_GAMES = {
  fast: () => { const s = pickOne(FAST); return { prompt: `⚡ اكتب هذي الجملة بأسرع وقت:\n**${s}**`, answers: [s], display: s, cmp: (i, a) => fold(i) === fold(a[0]) }; },
  brake: () => { const w = pickOne(WORDS); return { prompt: `🔨 فكّك الكلمة لحروف (اكتب كل حرف لحاله بمسافة بينهم):\n**${w}**`, answers: [w], display: [...fold(w)].join(" "), cmp: (i, a) => { const toks = String(i).split(/[\s,،\-_.]+/).filter(Boolean); const L = letters(a[0]); return toks.length === L.length && toks.every((t) => fold(t).length === 1) && toks.map(fold).join("") === L.join(""); } }; },
  integrate: () => { const w = pickOne(WORDS); return { prompt: `🧩 ركّب الحروف وكوّن الكلمة:\n**${shuffleWord(w)}**`, answers: [w], display: w, cmp: (i, a) => fold(i) === fold(a[0]) }; },
  flip: () => { const w = pickOne(WORDS); const rev = [...strip(w)].reverse().join(""); return { prompt: `🔄 اكتب الكلمة بالمقلوب (ابدأ بآخر حرف):\n**${w}**`, answers: [rev], display: rev, cmp: (i, a) => fold(i) === fold(a[0]) }; },
  letters: () => {
    const L = pickOne(Object.keys(LETTER_BANK));
    const all = Object.values(LETTER_BANK).flat();
    return { prompt: `🔤 اكتب اسم (حيوان أو فاكهة أو دولة) يبدأ بحرف **${L}**`, answers: all, display: pickOne(LETTER_BANK[L]), cmp: (i) => { const f = noAl(fold(i)); return !!f && f.startsWith(fold(L)) && LETTER_BANK[L].some((w) => noAl(fold(w)) === f); } };
  },
  plural: () => { const [s, p] = pickOne(PLURALS); return { prompt: `📚 وش جمع كلمة: **${s}**؟`, answers: [p], display: p, cmp: (i, a) => eqFold(i, a) }; },
  singular: () => { const [s, p] = pickOne(PLURALS); return { prompt: `📖 وش مفرد كلمة: **${p}**؟`, answers: [s], display: s, cmp: (i, a) => eqFold(i, a) }; },
  capitals: () => { const [c, a] = pickOne(CAPITALS); return { prompt: `🏙️ وش عاصمة **${c}**؟`, answers: a, display: a[0], cmp: (i, ans) => eqFold(i, ans) }; },
  math: mathQ,
  number: seqQ,
  word: () => {
    const w = pickOne(WORDS); const ch = [...strip(w)]; const idx = 1 + rnd(ch.length - 2); const miss = ch[idx]; ch[idx] = "＿";
    return { prompt: `✍️ أكمل الكلمة الناقصة:\n**${ch.join(" ")}**`, answers: [w], display: w, cmp: (i, a) => fold(i) === fold(a[0]) };
  },
  object: () => { const [e, a] = pickOne(EMOJI_OBJECTS); return { prompt: `🎒 وش هذا الغرض؟\n# ${e}`, answers: a, display: a[0], cmp: (i, ans) => eqFold(i, ans) }; },
  animals: () => { const [e, a] = pickOne(EMOJI_ANIMALS); return { prompt: `🐾 وش اسم هذا الحيوان؟\n# ${e}`, answers: a, display: a[0], cmp: (i, ans) => eqFold(i, ans) }; },
  companies: () => { const [q, a] = pickOne(COMPANIES); return { prompt: `🏢 خمّن الشركة:\n**${q}**`, answers: a, display: a[0], cmp: (i, ans) => eqFold(i, ans) }; },
  sort: () => {
    const nums = shuffle([...new Set(Array.from({ length: 12 }, () => 1 + rnd(99)))]).slice(0, 5);
    const asc = rnd(2) === 0; const sorted = [...nums].sort((x, y) => (asc ? x - y : y - x));
    return { prompt: `📊 رتّب الأرقام ${asc ? "**تصاعدياً**" : "**تنازلياً**"} (اكتبها بمسافات):\n**${nums.join("  ")}**`, answers: [sorted.join(" ")], display: sorted.join(" "), cmp: (i, a) => toLatinDigits(i).split(/[^\d]+/).filter(Boolean).join(" ") === a[0] };
  },
  spelling: () => {
    const [ok, bad] = pickOne(SPELLING); const opts = shuffle([ok, bad]);
    return { prompt: `📝 أي كتابة صحيحة إملائياً؟\n**${opts[0]}**  أو  **${opts[1]}**\n(اكتب الصحيحة)`, answers: [ok], display: ok, cmp: (i, a) => strip(i) === strip(a[0]) };
  },
  multiply: () => { const a = 3 + rnd(20), b = 2 + rnd(11); return { prompt: `✖️ كم ناتج: **${a} × ${b}**؟`, answers: [String(a * b)], display: String(a * b), exact: true }; },
  subtract: () => { const a = 50 + rnd(950), b = 10 + rnd(a - 20); return { prompt: `➖ كم ناتج: **${a} − ${b}**؟`, answers: [String(a - b)], display: String(a - b), exact: true }; },
  translate: () => {
    const [en, ar] = pickOne(TRANSLATE);
    return rnd(2)
      ? { prompt: `🌐 ترجم للعربي: **${en}**`, answers: ar, display: ar[0], cmp: (i, ans) => eqFold(i, ans) }
      : { prompt: `🌐 ترجم للإنجليزي: **${ar[0]}**`, answers: [en], display: en, cmp: (i, a) => fold(i) === fold(a[0]) };
  },
  drawing: () => { const [e, a] = pickOne(PICTO); return { prompt: `🎨 خمّن وش تعني هذي الرسمة؟\n# ${e}`, answers: a, display: a[0], cmp: (i, ans) => eqFold(i, ans) }; },
  replica: () => {
    const pool = ["🍎", "🍋", "⭐", "🔥", "💎", "🌙", "⚡", "🎯", "🐉", "☘️", "🎲", "🍀"]; const ab = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let s = ""; for (let i = 0; i < 4; i++) s += ab[rnd(ab.length)]; s += pickOne(pool) + pickOne(pool); for (let i = 0; i < 3; i++) s += ab[rnd(ab.length)];
    return { prompt: `🪞 انسخ الكود **بالضبط** (الحروف الكبيرة والصغيرة تفرق):\n\`${s}\``, answers: [s], display: s, cmp: (i, a) => String(i).trim() === a[0] };
  },
};
function shuffleWord(w) { const ch = [...strip(w)]; let s; let n = 0; do { s = shuffle(ch).join(" "); n++; } while (s.replace(/ /g, "") === ch.join("") && n < 10); return s; }

// الأمر -> [اسم اللعبة، عنوان، مدة بالثواني، نقاط]
const TEXT_CMDS = {
  "-سريع": ["fast", 30, 2], "-فكك": ["brake", 40, 3], "-ركب": ["integrate", 40, 3], "-اعكس": ["flip", 40, 4],
  "-حروف": ["letters", 40, 1], "-جمع": ["plural", 30, 2], "-مفرد": ["singular", 30, 2], "-عواصم": ["capitals", 30, 2],
  "-رياضيات": ["math", 30, 4], "-رقم": ["number", 40, 4], "-كلمة": ["word", 30, 2], "-غرض": ["object", 30, 1],
  "-حيوانات": ["animals", 30, 1], "-شركات": ["companies", 40, 3], "-رتب": ["sort", 40, 4], "-املاء": ["spelling", 30, 1],
  "-ضرب": ["multiply", 30, 3], "-طرح": ["subtract", 30, 2], "-ترجم": ["translate", 30, 3], "-رسم": ["drawing", 45, 2], "-تقليد": ["replica", 40, 4],
};
const ALIASES = {
  "-إملاء": "-املاء", "-ركّب": "-ركب", "-فكّك": "-فكك", "-سرعة": "-سريع", "-حساب": "-رياضيات", "-رياضه": "-رياضيات", "-اعواصم": "-عواصم",
  "-حيوان": "-حيوانات", "-شركة": "-شركات", "-ترتيب": "-رتب", "-نسخ": "-تقليد", "-الرسم": "-رسم", "-اكس_او": "-xo", "-اكسو": "-xo",
  "-حجر": "-حجرة", "-حجر_ورقة_مقص": "-حجرة", "-استغماء": "-استغماية", "-اختباء": "-استغماية", "-برا": "-برا_السالفة", "-براالسالفة": "-برا_السالفة",
  "-اربعه": "-اربعة", "-اربعة_متتالية": "-اربعة", "-قنبله": "-قنبلة", "-كراسي": "-كراسي", "-نقاط": "-نقاطي", "-رصيد": "-نقاطي", "-توب": "-المتصدرين",
  "-المتصدرون": "-المتصدرين", "-ترتيب_النقاط": "-المتصدرين", "-ايقاف": "-ايقاف", "-إيقاف": "-ايقاف", "-وقف": "-ايقاف", "-ستوب": "-ايقاف",
  "-متجر": "-المتجر", "-شراء": "-اشتري", "-اشتر": "-اشتري", "-اضف_نقاط": "-اضافة_نقاط", "-اضافه_نقاط": "-اضافة_نقاط", "-ازالة_نقاط": "-خصم_نقاط",
  "-ازاله_نقاط": "-خصم_نقاط", "-تحويل_نقاط": "-تحويل", "-الالعاب": "-العاب", "-ألعاب": "-العاب", "-الألعاب": "-العاب", "-فريق": "-تقسيم_فرق",
  "-فرق": "-تقسيم_فرق", "-نرد": "-نرد", "-سلسله": "-سلسلة", "-روليت": "-روليت", "-مافيا": "-مافيا", "-فعاليه": "-فعالية",
};

function startText(m, cmd) {
  const [name, secs, pts] = TEXT_CMDS[cmd];
  const g = TEXT_GAMES[name]();
  const timer = setTimeout(async () => {
    if (sessions.get(m.channel.id)?.timer !== timer) return;
    sessions.delete(m.channel.id);
    await m.channel.send({ embeds: [emb("⏰ انتهى الوقت!", `ما أحد جاوب، الإجابة: **${g.display}**`)] }).catch(() => {});
  }, secs * 1000);
  sessions.set(m.channel.id, { type: "text", g, pts, timer, starter: m.author.id });
  return m.channel.send({ embeds: [emb(`🎮 ${cmd}`, `${g.prompt}\n\n⏱️ عندكم ${secs} ثانية • الجائزة **${pts}** ravs`)] });
}

function guessNumber(m, s, text) {
  const n = Number(toLatinDigits(text.trim()));
  if (!/^[\d\u0660-\u0669]{1,3}$/.test(text.trim()) || !Number.isInteger(n) || n < 1 || n > 100) return false;
  if (n === s.target) {
    clearTimeout(s.timer); sessions.delete(m.channel.id);
    const p = addPts(m.author.id, s.pts);
    m.reply({ embeds: [emb("🏆 لدينا فائز!", `${m.author} خمّن الرقم **${s.target}** وربح **${s.pts}** ravs (رصيده ${p}).`)], allowedMentions: { users: [m.author.id], repliedUser: false } }).catch(() => {});
  } else { m.react(n < s.target ? "⬆️" : "⬇️").catch(() => {}); }
  return true;
}
function startGuess(m) {
  const target = 1 + rnd(100);
  const timer = setTimeout(async () => {
    if (sessions.get(m.channel.id)?.timer !== timer) return;
    sessions.delete(m.channel.id);
    await m.channel.send({ embeds: [emb("⏰ انتهى الوقت!", `الرقم كان **${target}**`)] }).catch(() => {});
  }, 90 * 1000);
  sessions.set(m.channel.id, { type: "guess", target, pts: 3, timer, starter: m.author.id });
  return m.channel.send({ embeds: [emb("🎯 خمّن الرقم", "اخترت رقم من **1 إلى 100**، اكتبوا تخميناتكم.\n⬆️ = الرقم أكبر • ⬇️ = الرقم أصغر\n⏱️ 90 ثانية • الجائزة **3** ravs")] });
}

// ---------- أدوات واجهة ----------
const btn = (id, label, style = ButtonStyle.Secondary, extra = {}) => { const b = new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style); if (extra.emoji) b.setEmoji(extra.emoji); if (extra.disabled) b.setDisabled(true); return b; };
const row = (...b) => new ActionRowBuilder().addComponents(...b);
const rows = (buttons, per = 5) => { const out = []; for (let i = 0; i < buttons.length; i += per) out.push(row(...buttons.slice(i, i + per))); return out; };
const nameOf = (guild, id) => guild.members.cache.get(id)?.displayName || `<@${id}>`;
const mention = (id) => `<@${id}>`;

async function safeEdit(msg, payload) { try { await msg.edit(payload); } catch { /* الرسالة انحذفت */ } }

// ---------- لوبي موحّد للألعاب الجماعية ----------
// يرجع قائمة اللاعبين بعد انتهاء مهلة الانضمام (أو إذا اكتمل العدد)
async function lobby(m, { key, title, desc, min, max = 20, secs = 25 }) {
  const players = new Set([m.author.id]);
  const id = `mg:join:${m.channel.id}:${Date.now()}`;
  const render = () => ({
    embeds: [emb(title, `${desc}\n\n👥 اللاعبين (${players.size}/${max}): ${[...players].map(mention).join(" ")}\n⏱️ ينتهي التسجيل بعد ${secs} ثانية • الحد الأدنى ${min}`)],
    components: [row(btn(id, "انضم", ButtonStyle.Success, { emoji: "✅" }), btn(`${id}:leave`, "انسحب", ButtonStyle.Secondary))],
  });
  const msg = await m.channel.send(render());
  const s = { type: "lobby", key, starter: m.author.id, timer: null };
  sessions.set(m.channel.id, s);
  return new Promise((resolve) => {
    const finish = async (ok) => {
      clearTimeout(s.timer); ctx.buttons.delete(id); ctx.buttons.delete(`${id}:leave`);
      await safeEdit(msg, { components: [] });
      if (sessions.get(m.channel.id) !== s) return resolve(null);
      resolve(ok ? [...players] : null);
    };
    s.onStop = () => finish(false).catch(() => {});
    ctx.buttons.set(id, async (i) => {
      if (players.has(i.user.id)) return i.reply({ content: "أنت منضم أصلاً ✅", flags: EPH });
      if (players.size >= max) return i.reply({ content: "اللعبة امتلأت.", flags: EPH });
      players.add(i.user.id); await i.update(render());
      if (players.size >= max) finish(true);
    });
    ctx.buttons.set(`${id}:leave`, async (i) => {
      if (!players.has(i.user.id)) return i.reply({ content: "أنت مو منضم.", flags: EPH });
      if (i.user.id === s.starter) return i.reply({ content: "أنت صاحب اللعبة، استخدم -ايقاف لإلغائها.", flags: EPH });
      players.delete(i.user.id); await i.update(render());
    });
    s.timer = setTimeout(async () => {
      if (players.size < min) {
        await finish(false);
        sessions.delete(m.channel.id);
        m.channel.send({ embeds: [emb("❌ ما اكتمل العدد", `لازم على الأقل ${min} لاعبين.`)] }).catch(() => {});
      } else finish(true);
    }, secs * 1000);
  });
}
function release(m, tag) { const s = sessions.get(m.channel.id); if (s) { clearTimeout(s.timer); sessions.delete(m.channel.id); } }
function claim(m, type, extra = {}) { const s = { type, starter: m.author.id, timer: null, ...extra }; sessions.set(m.channel.id, s); return s; }
const alive = (m, s) => sessions.get(m.channel.id) === s;

function win(channel, ids, game, pts) {
  const list = Array.isArray(ids) ? ids : [ids];
  list.forEach((id) => addPts(id, pts));
  return channel.send({ embeds: [emb(`🏆 فاز في ${game}!`, `${list.map(mention).join(" ")}\nربح **${pts}** ravs ${list.length > 1 ? "لكل واحد" : ""}`)], allowedMentions: { users: list } }).catch(() => {});
}

// ---------- تصويت عام على لاعبين (select menu) ----------
async function voteOn(channel, { title, desc, options, voters, secs }) {
  const id = `mg:vote:${channel.id}:${Date.now()}`;
  const menu = new StringSelectMenuBuilder().setCustomId(id).setPlaceholder("اختر اللاعب")
    .addOptions(options.slice(0, 25).map((o) => ({ label: String(o.label).slice(0, 90), value: o.value })));
  const msg = await channel.send({ embeds: [emb(title, `${desc}\n⏱️ ${secs} ثانية`)], components: [row(menu)] });
  const votes = new Map();
  return new Promise((resolve) => {
    let done = false;
    const end = async () => {
      if (done) return; done = true; clearTimeout(t); ctx.selects.delete(id);
      await safeEdit(msg, { components: [] });
      const tally = new Map(); for (const v of votes.values()) tally.set(v, (tally.get(v) || 0) + 1);
      resolve({ votes, tally });
    };
    const t = setTimeout(end, secs * 1000);
    ctx.selects.set(id, async (i) => {
      if (!voters.includes(i.user.id)) return i.reply({ content: "ما تقدر تصوّت الحين.", flags: EPH });
      votes.set(i.user.id, i.values[0]);
      await i.reply({ content: "✅ تم تسجيل صوتك.", flags: EPH });
      if (votes.size >= voters.length) end();
    });
  });
}
const topOf = (tally) => { let best = 0, ids = []; for (const [k, v] of tally) { if (v > best) { best = v; ids = [k]; } else if (v === best) ids.push(k); } return { best, ids }; };


// ---------- انتظار منافس للألعاب الثنائية (منشن أو زر) ----------
async function pairUp(m, { title, label, emoji }) {
  const mentioned = m.mentions.users.first();
  if (mentioned && !mentioned.bot && mentioned.id !== m.author.id) return [m.author.id, mentioned.id];
  const s = claim(m, "pair-wait");
  const id = `mg:pair:${m.channel.id}:${Date.now()}`;
  const msg = await m.channel.send({ embeds: [emb(title, `${m.author} يبي منافس! اضغط الزر للانضمام (30 ثانية).`)], components: [row(btn(id, label, ButtonStyle.Primary, { emoji }))] });
  const opp = await new Promise((resolve) => {
    s.timer = setTimeout(() => { ctx.buttons.delete(id); resolve(null); }, 30000);
    s.onStop = () => { clearTimeout(s.timer); ctx.buttons.delete(id); resolve(null); };
    ctx.buttons.set(id, async (i) => {
      if (i.user.id === m.author.id) return i.reply({ content: "ما تقدر تلعب ضد نفسك 😅", flags: EPH });
      clearTimeout(s.timer); ctx.buttons.delete(id); await i.deferUpdate(); resolve(i.user.id);
    });
  });
  await safeEdit(msg, { components: [] });
  const mine = alive(m, s);
  if (mine) release(m);
  if (!mine) return null;
  if (!opp) { await m.channel.send("⌛ ما انضم أحد.").catch(() => {}); return null; }
  return [m.author.id, opp];
}

// ======================= الألعاب الجماعية =======================

// ----- XO -----
const XO_LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
function xoWinner(b) { for (const [a, c, d] of XO_LINES) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a]; return b.every(Boolean) ? "draw" : null; }
async function gameXO(m) {
  const players = await pairUp(m, { title: "❌⭕ XO", label: "العب", emoji: "🎮" });
  if (!players) return;
  if (busy(m.channel.id)) return;
  const board = Array(9).fill(null); let turn = 0;
  const sess = claim(m, "xo");
  const gid = `mg:xo:${m.channel.id}:${Date.now()}`;
  const marks = ["❌", "⭕"];
  const render = (end) => ({
    embeds: [emb("❌⭕ XO", end || `${marks[0]} ${mention(players[0])}  ضد  ${marks[1]} ${mention(players[1])}\nالدور على: ${marks[turn]} ${mention(players[turn])}`)],
    components: [0, 1, 2].map((r) => row(...[0, 1, 2].map((c) => { const k = r * 3 + c; return btn(`${gid}:${k}`, board[k] ? (board[k] === "X" ? "❌" : "⭕") : "‎ ", board[k] ? (board[k] === "X" ? ButtonStyle.Danger : ButtonStyle.Primary) : ButtonStyle.Secondary, { disabled: !!board[k] || !!end }); }))),
  });
  const msg = await m.channel.send({ ...render(), allowedMentions: { users: players } });
  const cleanup = () => { for (let k = 0; k < 9; k++) ctx.buttons.delete(`${gid}:${k}`); clearTimeout(sess.timer); sessions.delete(m.channel.id); };
  const arm = () => { clearTimeout(sess.timer); sess.timer = setTimeout(async () => { cleanup(); await safeEdit(msg, render("⌛ انتهى الوقت (ما لعب أحد 60 ثانية).")); }, 60000); };
  sess.onStop = () => { for (let k = 0; k < 9; k++) ctx.buttons.delete(`${gid}:${k}`); safeEdit(msg, render("⏹️ تم إيقاف اللعبة.")); };
  arm();
  for (let k = 0; k < 9; k++) ctx.buttons.set(`${gid}:${k}`, async (i) => {
    if (i.user.id !== players[turn]) return i.reply({ content: players.includes(i.user.id) ? "مو دورك ⏳" : "أنت مو لاعب في هذي اللعبة.", flags: EPH });
    board[k] = turn === 0 ? "X" : "O";
    const w = xoWinner(board);
    if (w) {
      cleanup();
      if (w === "draw") return i.update(render("🤝 تعادل!"));
      addPts(players[turn], 2);
      return i.update({ ...render(`🏆 الفائز: ${marks[turn]} ${mention(players[turn])} (+2 ravs)`), allowedMentions: { users: [players[turn]] } });
    }
    turn = 1 - turn; arm(); await i.update(render());
  });
}

// ----- حجر ورقة مقص -----
async function gameRPS(m) {
  const players = await pairUp(m, { title: "✂️ حجر ورقة مقص", label: "أتحداك", emoji: "✊" });
  if (!players) return;
  if (busy(m.channel.id)) return;
  const sess = claim(m, "rps");
  const names = { r: "✊ حجر", p: "✋ ورقة", s: "✌️ مقص" };
  const beats = { r: "s", p: "r", s: "p" };
  let round = 1; const score = [0, 0];
  const base = `mg:rps:${m.channel.id}:${Date.now()}`;
  const stopAll = () => { for (const k of ["r", "p", "s"]) ctx.buttons.delete(`${base}:${k}`); clearTimeout(sess.timer); };
  sess.onStop = stopAll;
  while (alive(m, sess) && score[0] < 2 && score[1] < 2) {
    const picks = {};
    const mk = () => ({ embeds: [emb(`✂️ الجولة ${round} • النتيجة ${score[0]} - ${score[1]}`, `${mention(players[0])}  ضد  ${mention(players[1])}\nاختاروا (اختيارك يظهر لك بس) • 20 ثانية\n${Object.keys(picks).map((id) => `✅ ${mention(id)} اختار`).join("\n")}`)], components: [row(...["r", "p", "s"].map((k) => btn(`${base}:${k}`, names[k].split(" ")[1], ButtonStyle.Primary, { emoji: names[k].split(" ")[0] })))], allowedMentions: { users: [] } });
    const msg = await m.channel.send(mk());
    await new Promise((resolve) => {
      const t = setTimeout(resolve, 20000); sess.timer = t;
      for (const k of ["r", "p", "s"]) ctx.buttons.set(`${base}:${k}`, async (i) => {
        if (!players.includes(i.user.id)) return i.reply({ content: "أنت مو لاعب هنا.", flags: EPH });
        if (picks[i.user.id]) return i.reply({ content: "اخترت أصلاً.", flags: EPH });
        picks[i.user.id] = k;
        await i.reply({ content: `اخترت ${names[k]}`, flags: EPH });
        if (Object.keys(picks).length === 2) { clearTimeout(t); resolve(); } else safeEdit(msg, mk());
      });
      sess.onStop = () => { stopAll(); clearTimeout(t); resolve(); };
    });
    stopAll(); await safeEdit(msg, { components: [] });
    if (!alive(m, sess)) return;
    const [a, b] = players.map((id) => picks[id]);
    if (!a && !b) { release(m); return m.channel.send("⌛ ما اختار أحد، انتهت اللعبة."); }
    if (!a || !b) { const w = a ? players[0] : players[1]; release(m); await m.channel.send(`⌛ ${mention(a ? players[1] : players[0])} ما اختار.`); return win(m.channel, w, "حجر ورقة مقص", 1); }
    let res = "🤝 تعادل!";
    if (beats[a] === b) { score[0]++; res = `🏅 ${mention(players[0])} ياخذ الجولة`; } else if (beats[b] === a) { score[1]++; res = `🏅 ${mention(players[1])} ياخذ الجولة`; }
    await m.channel.send({ embeds: [emb(`الجولة ${round}`, `${mention(players[0])}: ${names[a]}\n${mention(players[1])}: ${names[b]}\n\n${res}`)], allowedMentions: { users: [] } });
    round++; await sleep(1500);
  }
  if (!alive(m, sess)) return;
  release(m);
  return win(m.channel, score[0] > score[1] ? players[0] : players[1], "حجر ورقة مقص", 1);
}

// ----- أربعة متتالية -----
const C4_ROWS = 6, C4_COLS = 7;
function c4Win(b, r, c, p) {
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    let n = 1;
    for (const s of [1, -1]) { let rr = r + dr * s, cc = c + dc * s; while (rr >= 0 && rr < C4_ROWS && cc >= 0 && cc < C4_COLS && b[rr][cc] === p) { n++; rr += dr * s; cc += dc * s; } }
    if (n >= 4) return true;
  }
  return false;
}
async function gameConnect(m) {
  const players = await pairUp(m, { title: "🔴🟡 أربعة متتالية", label: "العب", emoji: "🎮" });
  if (!players) return;
  if (busy(m.channel.id)) return;
  const sess = claim(m, "c4");
  const b = Array.from({ length: C4_ROWS }, () => Array(C4_COLS).fill(0));
  const disc = ["🔴", "🟡"]; let turn = 0; const gid = `mg:c4:${m.channel.id}:${Date.now()}`;
  const draw = () => b.map((r) => r.map((x) => (x ? disc[x - 1] : "⚫")).join("")).join("\n") + "\n1️⃣2️⃣3️⃣4️⃣5️⃣6️⃣7️⃣";
  const full = (c) => b[0][c] !== 0;
  const render = (end) => ({
    embeds: [emb("🔴🟡 أربعة متتالية", `${draw()}\n\n${end || `${disc[0]} ${mention(players[0])} ضد ${disc[1]} ${mention(players[1])}\nالدور على: ${disc[turn]} ${mention(players[turn])}`}`)],
    components: rows(Array.from({ length: C4_COLS }, (_, c) => btn(`${gid}:${c}`, String(c + 1), ButtonStyle.Secondary, { disabled: !!end || full(c) })), 4),
    allowedMentions: { users: [] },
  });
  const msg = await m.channel.send(render());
  const cleanup = () => { for (let c = 0; c < C4_COLS; c++) ctx.buttons.delete(`${gid}:${c}`); clearTimeout(sess.timer); sessions.delete(m.channel.id); };
  const arm = () => { clearTimeout(sess.timer); sess.timer = setTimeout(async () => { cleanup(); await safeEdit(msg, render("⌛ انتهى الوقت.")); }, 90000); };
  sess.onStop = () => { for (let c = 0; c < C4_COLS; c++) ctx.buttons.delete(`${gid}:${c}`); safeEdit(msg, render("⏹️ تم إيقاف اللعبة.")); };
  arm();
  for (let c = 0; c < C4_COLS; c++) ctx.buttons.set(`${gid}:${c}`, async (i) => {
    if (i.user.id !== players[turn]) return i.reply({ content: players.includes(i.user.id) ? "مو دورك ⏳" : "أنت مو لاعب هنا.", flags: EPH });
    let r = C4_ROWS - 1; while (r >= 0 && b[r][c]) r--;
    if (r < 0) return i.reply({ content: "العمود ممتلئ.", flags: EPH });
    b[r][c] = turn + 1;
    if (c4Win(b, r, c, turn + 1)) { cleanup(); addPts(players[turn], 3); return i.update({ ...render(`🏆 الفائز: ${disc[turn]} ${mention(players[turn])} (+3 ravs)`), allowedMentions: { users: [players[turn]] } }); }
    if (b[0].every(Boolean)) { cleanup(); return i.update(render("🤝 تعادل!")); }
    turn = 1 - turn; arm(); await i.update(render());
  });
}

// ----- القنبلة -----
async function gameBomb(m) {
  const players = await lobby(m, { key: "bomb", title: "💣 القنبلة", desc: "القنبلة تنتقل بين اللاعبين، ومن تنفجر في يده يطلع! آخر واحد يبقى يفوز.", min: 3, max: 15 });
  if (!players) return;
  const sess = sessions.get(m.channel.id); if (!sess) return;
  let left = [...players]; const bid = `mg:bomb:${m.channel.id}:${Date.now()}`;
  sess.type = "bomb"; sess.onStop = () => ctx.buttons.delete(bid);
  while (alive(m, sess) && left.length > 1) {
    let holder = pickOne(left); let exploded = false;
    const mk = (dis) => ({ embeds: [emb("💣 القنبلة", `القنبلة عند ${mention(holder)}!\nاضغط **مرّر** عشان ترميها على شخص ثاني قبل لا تنفجر 🔥\n👥 باقي: ${left.map(mention).join(" ")}`)], components: [row(btn(bid, "مرّر القنبلة", ButtonStyle.Danger, { emoji: "💣", disabled: dis }))], allowedMentions: { users: [holder] } });
    const msg = await m.channel.send(mk(false));
    await new Promise((resolve) => {
      const t = setTimeout(() => { exploded = true; resolve(); }, 8000 + rnd(14000)); sess.timer = t;
      sess.onStop = () => { clearTimeout(t); resolve(); };
      ctx.buttons.set(bid, async (i) => {
        if (i.user.id !== holder) return i.reply({ content: left.includes(i.user.id) ? "القنبلة مو عندك!" : "أنت طالع من اللعبة.", flags: EPH });
        const others = left.filter((x) => x !== holder); holder = pickOne(others); await i.update(mk(false));
      });
    });
    ctx.buttons.delete(bid);
    if (!alive(m, sess)) { await safeEdit(msg, { components: [] }); return; }
    if (exploded) { await safeEdit(msg, { embeds: [emb("💥 بووم!", `القنبلة انفجرت في ${mention(holder)}! ❌`)], components: [], allowedMentions: { users: [] } }); left = left.filter((x) => x !== holder); await sleep(1800); }
  }
  if (!alive(m, sess)) return; release(m);
  return win(m.channel, left[0], "القنبلة", 2);
}

// ----- الكراسي -----
async function gameChairs(m) {
  const players = await lobby(m, { key: "chairs", title: "🪑 الكراسي الموسيقية", desc: "لما توقف الموسيقى، اضغط على كرسي بسرعة! كل جولة ينقص كرسي ويطلع واحد.", min: 3, max: 16 });
  if (!players) return;
  const sess = sessions.get(m.channel.id); if (!sess) return;
  sess.type = "chairs"; let left = [...players]; const gid = `mg:chair:${m.channel.id}:${Date.now()}`;
  const clear = (n) => { for (let k = 0; k < n; k++) ctx.buttons.delete(`${gid}:${k}`); };
  let maxChairs = 0; sess.onStop = () => clear(maxChairs + 1);
  while (alive(m, sess) && left.length > 1) {
    const chairs = left.length - 1; maxChairs = chairs; const seats = Array(chairs).fill(null); const seatNames = Array(chairs).fill(""); let open = false;
    const mk = (disabled) => ({
      embeds: [emb("🪑 الكراسي الموسيقية", `${open ? "⏹️ **وقفت الموسيقى! اجلس بسرعة!**" : "🎵 الموسيقى شغالة... انتظر"}\n👥 باقي: ${left.map(mention).join(" ")}`)],
      components: rows(seats.map((s, k) => btn(`${gid}:${k}`, s ? (seatNames[k] || "جالس").slice(0, 12) : "🪑", s ? ButtonStyle.Success : ButtonStyle.Primary, { disabled: disabled || !!s || !open })), 5), allowedMentions: { users: [] },
    });
    const msg = await m.channel.send(mk(false));
    await sleep(3000 + rnd(6000)); if (!alive(m, sess)) { clear(chairs); return; }
    open = true; await safeEdit(msg, mk(false));
    await new Promise((resolve) => {
      const t = setTimeout(resolve, 9000); sess.timer = t; sess.onStop = () => { clearTimeout(t); resolve(); };
      seats.forEach((_, k) => ctx.buttons.set(`${gid}:${k}`, async (i) => {
        if (!left.includes(i.user.id)) return i.reply({ content: "أنت طالع من اللعبة.", flags: EPH });
        if (seats.includes(i.user.id)) return i.reply({ content: "أنت جالس أصلاً 😅", flags: EPH });
        if (seats[k]) return i.reply({ content: "انحجز!", flags: EPH });
        seats[k] = i.user.id; seatNames[k] = i.member?.displayName || i.user.username; await i.update(mk(false));
        if (seats.every(Boolean)) { clearTimeout(t); resolve(); }
      }));
    });
    clear(chairs); if (!alive(m, sess)) return;
    await safeEdit(msg, mk(true));
    const seated = seats.filter(Boolean);
    if (!seated.length) { release(m); return m.channel.send("😴 ما جلس أحد، انتهت اللعبة بدون فائز."); }
    const out = left.filter((x) => !seated.includes(x)); left = seated;
    await m.channel.send({ embeds: [emb("❌ طلعوا", out.map(mention).join(" ") || "لا أحد")], allowedMentions: { users: [] } }); await sleep(1500);
  }
  if (!alive(m, sess)) return; release(m);
  return win(m.channel, left[0], "الكراسي", 2);
}

// ----- روليت (إقصاء) / تقسيم فرق -----
async function gameRoulette(m) {
  const players = await lobby(m, { key: "roulette", title: "🎰 الروليت", desc: "البوت يلف الروليت ويطلع لاعب كل جولة، وآخر واحد يبقى يفوز!", min: 3, max: 20 });
  if (!players) return;
  const sess = sessions.get(m.channel.id); if (!sess) return; sess.type = "roulette"; let left = [...players];
  while (alive(m, sess) && left.length > 1) {
    const out = pickOne(left);
    const msg = await m.channel.send({ embeds: [emb("🎰 الروليت يلف...", "🌀🌀🌀")] }); await sleep(2500);
    if (!alive(m, sess)) return;
    left = left.filter((x) => x !== out);
    await safeEdit(msg, { embeds: [emb("🎯 وقف على...", `❌ ${mention(out)} طلع!\n👥 باقي: ${left.map(mention).join(" ")}`)], allowedMentions: { users: [] } }); await sleep(1500);
  }
  if (!alive(m, sess)) return; release(m);
  return win(m.channel, left[0], "الروليت", 1);
}
async function gameTeams(m) {
  const players = await lobby(m, { key: "teams", title: "👥 تقسيم الفرق", desc: "ينضم اللاعبين ويقسمهم البوت عشوائياً لفريقين.", min: 2, max: 25 });
  if (!players) return; release(m);
  const sh = shuffle(players); const half = Math.ceil(sh.length / 2);
  return m.channel.send({ embeds: [emb("👥 الفرق", `🔵 **الفريق الأزرق**\n${sh.slice(0, half).map(mention).join("\n")}\n\n🔴 **الفريق الأحمر**\n${sh.slice(half).map(mention).join("\n")}`)], allowedMentions: { users: [] } });
}

// ----- النرد -----
async function gameDice(m) {
  const s = claim(m, "dice"); const id = `mg:dice:${m.channel.id}:${Date.now()}`; const rolls = new Map();
  const render = (end) => ({ embeds: [emb("🎲 النرد", `${end || "اضغط الزر وارمِ النرد! الأعلى يفوز (30 ثانية)."}\n\n${[...rolls].map(([u, r]) => `${mention(u)} 🎲 **${r}**`).join("\n") || "لا أحد رمى بعد."}`)], components: end ? [] : [row(btn(id, "ارمِ النرد", ButtonStyle.Primary, { emoji: "🎲" }))], allowedMentions: { users: [] } });
  const msg = await m.channel.send(render());
  ctx.buttons.set(id, async (i) => {
    if (rolls.has(i.user.id)) return i.reply({ content: `رميت أصلاً: **${rolls.get(i.user.id)}**`, flags: EPH });
    rolls.set(i.user.id, 1 + rnd(6) + 1 + rnd(6)); await i.update(render());
  });
  const finish = async () => {
    ctx.buttons.delete(id); if (!alive(m, s)) return; release(m);
    if (!rolls.size) return safeEdit(msg, render("⌛ ما رمى أحد."));
    const best = Math.max(...rolls.values()); const winners = [...rolls].filter(([, r]) => r === best).map(([u]) => u);
    await safeEdit(msg, render(`🏆 الأعلى: **${best}**`)); return win(m.channel, winners, "النرد", 1);
  };
  s.timer = setTimeout(finish, 30000); s.onStop = () => { ctx.buttons.delete(id); safeEdit(msg, render("⏹️ تم الإيقاف.")); };
}

// ----- فعالية / سحب (للإدارة) -----
async function gameEvent(m, args) {
  if (!ctx.isStaff(m.member)) return m.reply({ content: "هذا الأمر للإدارة فقط.", allowedMentions: { repliedUser: false } });
  const prize = args.trim() || "جائزة مفاجأة 🎁"; const s = claim(m, "event"); const id = `mg:event:${m.channel.id}:${Date.now()}`; const joined = new Set();
  const render = (end) => ({ embeds: [emb("🎉 فعالية", `**الجائزة:** ${prize}\n${end || "اضغط الزر للدخول في السحب (60 ثانية)."}\n\n👥 المشاركين: **${joined.size}**`)], components: end ? [] : [row(btn(id, "شارك", ButtonStyle.Success, { emoji: "🎉" }))] });
  const msg = await m.channel.send(render());
  ctx.buttons.set(id, async (i) => { if (joined.has(i.user.id)) return i.reply({ content: "أنت مشارك أصلاً ✅", flags: EPH }); joined.add(i.user.id); await i.update(render()); });
  s.timer = setTimeout(async () => {
    ctx.buttons.delete(id); if (!alive(m, s)) return; release(m);
    if (!joined.size) return safeEdit(msg, render("⌛ ما شارك أحد."));
    const w = pickOne([...joined]); await safeEdit(msg, render(`🏆 الفائز: ${mention(w)}`));
    m.channel.send({ content: `🎉 مبروك ${mention(w)}! فزت بـ **${prize}**`, allowedMentions: { users: [w] } });
  }, 60000);
  s.onStop = () => { ctx.buttons.delete(id); safeEdit(msg, render("⏹️ تم إلغاء الفعالية.")); };
}

// ----- السلسلة (أول حرف = آخر حرف) -----
const lastLetter = (w) => { const f = fold(w); return f[f.length - 1]; };
async function gameChain(m) {
  const players = await lobby(m, { key: "chain", title: "🔗 السلسلة", desc: "كل لاعب يكتب كلمة تبدأ بآخر حرف من كلمة اللي قبله (بدون تكرار). عندك 15 ثانية لدورك!", min: 2, max: 12 });
  if (!players) return;
  const sess = sessions.get(m.channel.id); if (!sess) return; sess.type = "chain";
  let left = shuffle(players); let idx = 0; const used = new Set(); let need = null;
  const starter = pickOne(["سماء", "قمر", "نجمة", "بحر", "جبل", "كتاب", "مدينة", "نهر", "حصان", "طائر"]); used.add(fold(starter)); need = lastLetter(starter);
  const ask = async () => {
    clearTimeout(sess.timer); const cur = left[idx % left.length]; sess.turn = cur;
    await m.channel.send({ embeds: [emb("🔗 السلسلة", `الكلمة الأخيرة تنتهي بحرف **${need}**\nدورك ${mention(cur)} — اكتب كلمة تبدأ بـ **${need}** (15 ثانية)`)], allowedMentions: { users: [cur] } });
    sess.timer = setTimeout(() => out(cur, "انتهى وقتك"), 15000);
  };
  const out = async (who, why) => {
    if (!alive(m, sess)) return; clearTimeout(sess.timer);
    left = left.filter((x) => x !== who); await m.channel.send({ content: `❌ ${mention(who)} طلع (${why}).`, allowedMentions: { users: [] } });
    if (left.length <= 1) { release(m); return left[0] ? win(m.channel, left[0], "السلسلة", 4) : null; }
    idx = idx % left.length; await ask();
  };
  sess.onMessage = async (msg) => {
    if (msg.author.id !== sess.turn) return false; const t = msg.content.trim();
    if (!t || t.split(/\s+/).length > 2 || t.length > 25 || /[0-9]/.test(t)) return false;
    const f = fold(t);
    if (f.length < 2) return false;
    if (f[0] !== fold(need)) { msg.react("❌").catch(() => {}); return true; }
    if (used.has(f)) { msg.react("🔁").catch(() => {}); return true; }
    used.add(f); need = lastLetter(t); idx++; msg.react("✅").catch(() => {}); await ask(); return true;
  };
  await ask();
}

// ----- استغماية (اختباء) -----
const HIDE_SPOTS = ["🚪 الخزانة", "🛏️ تحت السرير", "🌳 الشجرة", "📦 الصندوق", "🚿 الحمام", "🛋️ ورا الكنبة"];
async function gameHide(m) {
  const players = await lobby(m, { key: "hide", title: "🙈 الاستغماية", desc: "كل لاعب يختار مخبأ سري، والباحث (البوت) يفتش مخبأ كل جولة. اللي يتلقاه يطلع! آخر واحد يفوز.", min: 3, max: 15 });
  if (!players) return;
  const sess = sessions.get(m.channel.id); if (!sess) return; sess.type = "hide";
  const gid = `mg:hide:${m.channel.id}:${Date.now()}`; const choice = new Map();
  const msg = await m.channel.send({ embeds: [emb("🙈 اختاروا مخبأكم!", "اضغط على مخبأ (اختيارك يظهر لك بس) — 25 ثانية.\nاللي ما يختار يختاره البوت عشوائي.")], components: rows(HIDE_SPOTS.map((s, k) => btn(`${gid}:${k}`, s.split(" ").slice(1).join(" "), ButtonStyle.Primary, { emoji: s.split(" ")[0] })), 3) });
  await new Promise((resolve) => {
    const t = setTimeout(resolve, 25000); sess.timer = t; sess.onStop = () => { clearTimeout(t); resolve(); };
    HIDE_SPOTS.forEach((_, k) => ctx.buttons.set(`${gid}:${k}`, async (i) => {
      if (!players.includes(i.user.id)) return i.reply({ content: "أنت مو لاعب هنا.", flags: EPH });
      choice.set(i.user.id, k); await i.reply({ content: `اخترت ${HIDE_SPOTS[k]} 🤫`, flags: EPH });
      if (choice.size === players.length) { clearTimeout(t); resolve(); }
    }));
  });
  HIDE_SPOTS.forEach((_, k) => ctx.buttons.delete(`${gid}:${k}`)); await safeEdit(msg, { components: [] });
  if (!alive(m, sess)) return;
  for (const p of players) if (!choice.has(p)) choice.set(p, rnd(HIDE_SPOTS.length));
  let left = [...players]; const order = shuffle(HIDE_SPOTS.map((_, k) => k));
  await m.channel.send("🔍 الباحث بدأ يفتش...");
  for (const k of order) {
    await sleep(3000); if (!alive(m, sess)) return;
    const caught = left.filter((p) => choice.get(p) === k);
    if (caught.length === left.length) { // الكل في نفس المخبأ: فوز مشترك
      await m.channel.send({ embeds: [emb(`🔦 فتّش ${HIDE_SPOTS[k]}`, `لقى الكل! ${caught.map(mention).join(" ")}`)], allowedMentions: { users: [] } });
      release(m); return win(m.channel, caught, "الاستغماية", 1);
    }
    await m.channel.send({ embeds: [emb(`🔦 فتّش ${HIDE_SPOTS[k]}`, caught.length ? `😱 لقى: ${caught.map(mention).join(" ")} ❌` : "ما لقى أحد 😮‍💨")], allowedMentions: { users: [] } });
    left = left.filter((p) => !caught.includes(p));
    if (left.length === 1) { release(m); return win(m.channel, left[0], "الاستغماية", 2); }
  }
  release(m); return win(m.channel, left, "الاستغماية", 2);
}

// ----- برا السالفة -----
const BARA_TOPICS = [["🍕", "بيتزا"], ["🏖️", "شاطئ"], ["⚽", "كرة القدم"], ["🕌", "المسجد"], ["✈️", "المطار"], ["🏥", "المستشفى"], ["🏫", "المدرسة"], ["🍔", "برجر"], ["🐪", "الجمل"], ["⛏️", "ماينكرافت"], ["🚓", "الشرطة"], ["☕", "القهوة"], ["🎂", "عيد ميلاد"], ["🛒", "السوبرماركت"], ["🏔️", "الجبل"], ["🎮", "البلايستيشن"]];
async function gameBara(m) {
  const players = await lobby(m, { key: "bara", title: "🕵️ برا السالفة", desc: "الكل يعرف الموضوع إلا واحد (برا السالفة). تناقشون وتلمّحون بدون ما تصرحون، ثم تصوّتون عليه!", min: 3, max: 15 });
  if (!players) return;
  const sess = sessions.get(m.channel.id); if (!sess) return; sess.type = "bara";
  const [emoji, topic] = pickOne(BARA_TOPICS); const outsider = pickOne(players); const rid = `mg:bara:${m.channel.id}:${Date.now()}`;
  await m.channel.send({ embeds: [emb("🕵️ برا السالفة", "اضغط الزر لتعرف دورك (يظهر لك بس).\nبعدها عندكم **دقيقتين** للنقاش، وكل واحد يوصف الموضوع بجملة بدون ما يسميه!")], components: [row(btn(rid, "اعرف دوري", ButtonStyle.Primary, { emoji: "👁️" }))] });
  ctx.buttons.set(rid, async (i) => { if (!players.includes(i.user.id)) return i.reply({ content: "أنت مو لاعب.", flags: EPH }); return i.reply({ content: i.user.id === outsider ? "🕵️ **أنت برا السالفة!** حاول تعرف الموضوع من كلامهم." : `✅ الموضوع: **${emoji} ${topic}**`, flags: EPH }); });
  await new Promise((r) => { sess.timer = setTimeout(r, 120000); sess.onStop = () => { clearTimeout(sess.timer); r(); }; });
  ctx.buttons.delete(rid); if (!alive(m, sess)) return;
  const { tally } = await voteOn(m.channel, { title: "🗳️ مين برا السالفة؟", desc: "اختار اللي تشك فيه.", options: players.map((p) => ({ label: nameOf(m.guild, p), value: p })), voters: players, secs: 45 });
  if (!alive(m, sess)) return;
  const { best, ids } = topOf(tally);
  if (!best || ids.length !== 1 || ids[0] !== outsider) {
    release(m); await m.channel.send({ embeds: [emb("🕵️ برا السالفة فاز!", `برا السالفة كان ${mention(outsider)} والموضوع **${emoji} ${topic}**`)], allowedMentions: { users: [] } });
    return win(m.channel, outsider, "برا السالفة", 4);
  }
  await m.channel.send({ content: `✅ صح! ${mention(outsider)} هو برا السالفة. عندك 20 ثانية تخمّن الموضوع وتفوز!`, allowedMentions: { users: [outsider] } });
  const guess = await new Promise((resolve) => {
    sess.timer = setTimeout(() => resolve(null), 20000); sess.onStop = () => { clearTimeout(sess.timer); resolve(null); };
    sess.onMessage = async (msg) => { if (msg.author.id !== outsider) return false; resolve(msg.content); return true; };
  });
  if (!alive(m, sess)) return; release(m);
  if (guess && (fold(guess).includes(fold(topic)))) { await m.channel.send(`😮 ${mention(outsider)} خمّن الموضوع صح (**${topic}**)! برا السالفة يفوز!`); return win(m.channel, outsider, "برا السالفة", 4); }
  await m.channel.send(`🎉 الموضوع كان **${emoji} ${topic}** وبرا السالفة ما عرفه.`);
  return win(m.channel, players.filter((p) => p !== outsider), "برا السالفة", 3);
}

// ----- مافيا -----
async function gameMafia(m) {
  const players = await lobby(m, { key: "mafia", title: "🎭 المافيا", desc: "فيه مافيا ومواطنين وطبيب ومحقق. بالليل المافيا تقتل، وبالنهار تصوّتون على مين تشكون فيه!", min: 5, max: 15, secs: 40 });
  if (!players) return;
  const sess = sessions.get(m.channel.id); if (!sess) return; sess.type = "mafia";
  const sh = shuffle(players); const nM = Math.max(1, Math.floor(players.length / 4)); const role = new Map();
  sh.slice(0, nM).forEach((p) => role.set(p, "mafia")); role.set(sh[nM], "doctor"); role.set(sh[nM + 1], "detective"); sh.slice(nM + 2).forEach((p) => role.set(p, "citizen"));
  const RN = { mafia: "🔪 مافيا", doctor: "🩺 طبيب", detective: "🕵️ محقق", citizen: "👤 مواطن" };
  const rid = `mg:mrole:${m.channel.id}:${Date.now()}`;
  await m.channel.send({ embeds: [emb("🎭 بدأت المافيا!", `عدد اللاعبين ${players.length} • المافيا ${nM}\nاضغط الزر لتعرف دورك (يظهر لك بس). بعد 20 ثانية تبدأ الليلة الأولى.`)], components: [row(btn(rid, "اعرف دوري", ButtonStyle.Primary, { emoji: "🎭" }))] });
  ctx.buttons.set(rid, async (i) => {
    if (!role.has(i.user.id)) return i.reply({ content: "أنت مو لاعب.", flags: EPH });
    const r = role.get(i.user.id); const mates = r === "mafia" ? `\nزملاءك: ${[...role].filter(([p, x]) => x === "mafia" && p !== i.user.id).map(([p]) => mention(p)).join(" ") || "ما عندك زميل"}` : "";
    return i.reply({ content: `دورك: **${RN[r]}**${mates}`, flags: EPH });
  });
  await new Promise((r) => { sess.timer = setTimeout(r, 20000); sess.onStop = () => { clearTimeout(sess.timer); r(); }; });
  if (!alive(m, sess)) return;
  let left = [...players]; let night = 1; let idle = 0;
  const check = () => { const mf = left.filter((p) => role.get(p) === "mafia").length; const ot = left.length - mf; if (mf === 0) return "citizens"; if (mf >= ot) return "mafia"; return null; };
  while (alive(m, sess)) {
    // --- الليل ---
    const nid = `mg:mnight:${m.channel.id}:${Date.now()}`; const acts = {}; const needed = left.filter((p) => ["mafia", "doctor", "detective"].includes(role.get(p)));
    const nmsg = await m.channel.send({ embeds: [emb(`🌙 الليلة ${night}`, "الكل نايم... اللي له دور يضغط الزر وينفذ دوره (40 ثانية).")], components: [row(btn(nid, "نفّذ دورك", ButtonStyle.Secondary, { emoji: "🌙" }))] });
    await new Promise((resolve) => {
      const t = setTimeout(resolve, 40000); sess.timer = t; sess.onStop = () => { clearTimeout(t); resolve(); };
      const done = () => { if (needed.every((p) => acts[p] !== undefined)) { clearTimeout(t); resolve(); } };
      ctx.buttons.set(nid, async (i) => {
        const r = role.get(i.user.id);
        if (!left.includes(i.user.id) || !["mafia", "doctor", "detective"].includes(r)) return i.reply({ content: "نم مرتاح 😴 ما عندك دور بالليل.", flags: EPH });
        if (acts[i.user.id] !== undefined) return i.reply({ content: "نفذت دورك أصلاً.", flags: EPH });
        const sid = `${nid}:${i.user.id}`;
        const opts = left.filter((p) => !(r === "mafia" && role.get(p) === "mafia")).map((p) => ({ label: nameOf(m.guild, p).slice(0, 90), value: p }));
        const menu = new StringSelectMenuBuilder().setCustomId(sid).setPlaceholder(r === "mafia" ? "اختر ضحيتك" : r === "doctor" ? "اختر من تنقذ" : "اختر من تحقق فيه").addOptions(opts.slice(0, 25));
        ctx.selects.set(sid, async (si) => { acts[i.user.id] = si.values[0]; ctx.selects.delete(sid); const extra = r === "detective" ? `\nنتيجة التحقيق: ${nameOf(m.guild, si.values[0])} **${role.get(si.values[0]) === "mafia" ? "مافيا 🔪" : "بريء ✅"}**` : ""; await si.update({ content: `✅ تم.${extra}`, components: [] }); done(); });
        return i.reply({ content: `دورك: **${RN[r]}**`, components: [row(menu)], flags: EPH });
      });
    });
    ctx.buttons.delete(nid); await safeEdit(nmsg, { components: [] }); if (!alive(m, sess)) return;
    const mafiaVotes = left.filter((p) => role.get(p) === "mafia").map((p) => acts[p]).filter(Boolean);
    const tally = new Map(); mafiaVotes.forEach((v) => tally.set(v, (tally.get(v) || 0) + 1));
    const target = tally.size ? pickOne(topOf(tally).ids) : null; const saved = left.filter((p) => role.get(p) === "doctor").map((p) => acts[p]).includes(target);
    const before = left.length;
    let report = "🌅 طلع الصباح...\n";
    if (target && !saved) { left = left.filter((p) => p !== target); report += `💀 ${mention(target)} انقتل الليلة! (كان **${RN[role.get(target)]}**)`; }
    else report += target ? "🩺 الطبيب أنقذ الضحية! ما مات أحد." : "😴 ليلة هادية، ما مات أحد.";
    await m.channel.send({ embeds: [emb(`☀️ النهار ${night}`, report)], allowedMentions: { users: [] } });
    let w = check(); if (w) return endMafia(m, w, players, role);
    // --- التصويت ---
    const { tally: vt } = await voteOn(m.channel, { title: "🗳️ مين المافيا؟", desc: "صوّتوا على اللي تشكون فيه، الأكثر أصوات يطلع.", options: left.map((p) => ({ label: nameOf(m.guild, p), value: p })), voters: left, secs: 60 });
    if (!alive(m, sess)) return;
    const { best, ids } = topOf(vt);
    if (best && ids.length === 1) { left = left.filter((p) => p !== ids[0]); await m.channel.send({ embeds: [emb("⚖️ حكم الأغلبية", `${mention(ids[0])} انطرد! كان **${RN[role.get(ids[0])]}**`)], allowedMentions: { users: [] } }); }
    else await m.channel.send("⚖️ تعادل أو ما صوّت أحد، ما طلع أحد.");
    w = check(); if (w) return endMafia(m, w, players, role);
    idle = left.length === before && !(best && ids.length === 1) ? idle + 1 : 0;
    if (idle >= 3) { release(m); return m.channel.send({ embeds: [emb("😴 توقفت المافيا", "ما صار شي لثلاث جولات، تم إنهاء اللعبة بدون فائز.")] }); }
    night++;
  }
}
async function endMafia(m, winner, players, role) {
  release(m);
  const reveal = players.map((p) => `${mention(p)}: ${role.get(p) === "mafia" ? "🔪 مافيا" : role.get(p) === "doctor" ? "🩺 طبيب" : role.get(p) === "detective" ? "🕵️ محقق" : "👤 مواطن"}`).join("\n");
  await m.channel.send({ embeds: [emb(winner === "mafia" ? "🔪 فازت المافيا!" : "🎉 فاز المواطنين!", reveal)], allowedMentions: { users: [] } });
  const winners = players.filter((p) => (role.get(p) === "mafia") === (winner === "mafia"));
  return win(m.channel, winners, "المافيا", 5);
}

// ======================= التصويت العام =======================
async function cmdPoll(m, args) {
  const parts = args.split("|").map((x) => x.trim()).filter(Boolean);
  if (parts.length < 3) return m.reply({ content: "الاستخدام:\n`-تصويت السؤال | خيار1 | خيار2 | خيار3`", allowedMentions: { repliedUser: false } });
  const q = parts[0].slice(0, 200); const opts = parts.slice(1, 6).map((x) => x.slice(0, 60)); const votes = new Map(); const base = `mg:poll:${m.channel.id}:${Date.now()}`; const secs = 120;
  const render = (end) => { const total = votes.size || 1; return { embeds: [emb(`📊 ${q}`, `${opts.map((o, k) => { const n = [...votes.values()].filter((v) => v === k).length; const pct = Math.round((n / total) * 100); return `**${k + 1}. ${o}**\n${"█".repeat(Math.round(pct / 10))}${"░".repeat(10 - Math.round(pct / 10))} ${n} (${pct}%)`; }).join("\n\n")}\n\n${end || `⏱️ ينتهي بعد ${secs / 60} دقيقة • صوت واحد لكل شخص (تقدر تغيّره)`}`)], components: end ? [] : [row(...opts.map((o, k) => btn(`${base}:${k}`, o.slice(0, 30), ButtonStyle.Primary)))] }; };
  const msg = await m.channel.send(render());
  opts.forEach((_, k) => ctx.buttons.set(`${base}:${k}`, async (i) => { votes.set(i.user.id, k); await i.update(render()); }));
  setTimeout(async () => { opts.forEach((_, k) => ctx.buttons.delete(`${base}:${k}`)); await safeEdit(msg, render("🔒 انتهى التصويت.")); }, secs * 1000).unref?.();
}

// ======================= النقاط والمتجر =======================
const medal = (i) => ["🥇", "🥈", "🥉"][i] || `**${i + 1}.**`;
async function cmdPoints(m) {
  const u = m.mentions.users.first() || m.author; const a = db[u.id]; const items = a?.items?.length ? a.items.map((id) => STORE.find((s) => s.id === id)?.name).filter(Boolean).join(" ") : "—";
  const rank = Object.entries(db).sort((x, y) => y[1].p - x[1].p).findIndex(([id]) => id === u.id);
  return m.reply({ embeds: [emb(`💰 رصيد ${u.displayName || u.username}`, `النقاط: **${getPts(u.id)}**\nالترتيب: ${rank >= 0 ? `#${rank + 1}` : "—"}\nالشارات: ${items}`)], allowedMentions: { repliedUser: false } });
}
async function cmdTop(m) {
  const top = Object.entries(db).filter(([, v]) => v.p > 0).sort((a, b) => b[1].p - a[1].p).slice(0, 10);
  if (!top.length) return m.reply({ content: "ما فيه نقاط بعد، العبوا أول 🎮", allowedMentions: { repliedUser: false } });
  return m.reply({ embeds: [emb("🏆 المتصدرين", top.map(([id, v], i) => `${medal(i)} <@${id}> — **${v.p}** ravs`).join("\n"))], allowedMentions: { parse: [], repliedUser: false } });
}
async function cmdTransfer(m, args) {
  const u = m.mentions.users.first(); const n = parseInt(toLatinDigits(args.replace(/<@!?\d+>/g, "")).match(/\d+/)?.[0], 10);
  if (!u || u.bot || u.id === m.author.id || !n || n < 1) return m.reply({ content: "الاستخدام: `-تحويل @شخص 100`", allowedMentions: { repliedUser: false } });
  if (getPts(m.author.id) < n) return m.reply({ content: `رصيدك ما يكفي (عندك ${getPts(m.author.id)}).`, allowedMentions: { repliedUser: false } });
  addPts(m.author.id, -n); addPts(u.id, n);
  return m.reply({ content: `✅ حوّلت **${n}** ravs إلى ${u}.`, allowedMentions: { users: [u.id], repliedUser: false } });
}
async function cmdStore(m) {
  return m.reply({ embeds: [emb("🛒 المتجر", `${STORE.map((s) => `**${s.id}.** ${s.name} — ${s.price} ravs`).join("\n")}\n\nللشراء اكتب: \`-اشتري رقم_العنصر\`\nرصيدك: **${getPts(m.author.id)}**`)], allowedMentions: { repliedUser: false } });
}
async function cmdBuy(m, args) {
  const id = parseInt(toLatinDigits(args).match(/\d+/)?.[0], 10); const it = STORE.find((s) => s.id === id);
  if (!it) return m.reply({ content: "اكتب رقم عنصر موجود في `-المتجر`.", allowedMentions: { repliedUser: false } });
  const a = acct(m.author.id); if (a.items.includes(it.id)) return m.reply({ content: "عندك هذا العنصر أصلاً ✅", allowedMentions: { repliedUser: false } });
  if (a.p < it.price) return m.reply({ content: `تحتاج **${it.price - a.p}** ravs زيادة.`, allowedMentions: { repliedUser: false } });
  if (it.roleId) { try { await m.member.roles.add(it.roleId); } catch { return m.reply({ content: "ما قدرت أعطيك الرتبة (تأكد من صلاحيات البوت وترتيب الرتبة).", allowedMentions: { repliedUser: false } }); } }
  a.p -= it.price; a.items.push(it.id); saveDb();
  return m.reply({ content: `🎉 اشتريت **${it.name}**! باقي رصيدك ${a.p}.`, allowedMentions: { repliedUser: false } });
}
async function cmdAdjust(m, args, sign) {
  if (!ctx.isStaff(m.member)) return m.reply({ content: "هذا الأمر للإدارة فقط.", allowedMentions: { repliedUser: false } });
  const u = m.mentions.users.first(); const n = parseInt(toLatinDigits(args.replace(/<@!?\d+>/g, "")).match(/\d+/)?.[0], 10);
  if (!u || !n || n < 1) return m.reply({ content: `الاستخدام: \`${sign > 0 ? "-اضافة_نقاط" : "-خصم_نقاط"} @شخص 100\``, allowedMentions: { repliedUser: false } });
  const p = addPts(u.id, sign * n);
  return m.reply({ content: `✅ ${sign > 0 ? "أضفت" : "خصمت"} **${n}** ravs ${sign > 0 ? "إلى" : "من"} ${u}. رصيده الآن **${p}**.`, allowedMentions: { users: [u.id], repliedUser: false } });
}
async function cmdStop(m) {
  const s = sessions.get(m.channel.id); const old = ctx.activeGames?.get(m.channel.id);
  if (!s && !old) return m.reply({ content: "ما فيه لعبة شغالة هنا.", allowedMentions: { repliedUser: false } });
  if (!ctx.isStaff(m.member) && s?.starter !== m.author.id) return m.reply({ content: "اللي بدأ اللعبة أو الإدارة بس يقدرون يوقفونها.", allowedMentions: { repliedUser: false } });
  if (s) endSession(m.channel.id);
  if (old) { clearTimeout(old.timer); ctx.activeGames.delete(m.channel.id); }
  return m.channel.send({ embeds: [emb("⏹️ تم إيقاف اللعبة", `بواسطة ${m.author}`)], allowedMentions: { users: [] } });
}

// ======================= قائمة الألعاب =======================
const LIST = {
  group: ["-xo", "-استغماية", "-كراسي", "-حجرة", "-قنبلة", "-اربعة", "-مافيا", "-برا_السالفة", "-روليت", "-تقسيم_فرق", "-سلسلة", "-تقليد", "-رسم", "-نرد", "-فعالية"],
  solo: ["-سريع", "-فكك", "-ركب", "-اعكس", "-حروف", "-جمع", "-مفرد", "-عواصم", "-اعلام", "-رياضيات", "-رقم", "-كلمة", "-غرض", "-خمن", "-حيوانات", "-شركات", "-رتب", "-املاء", "-ضرب", "-طرح", "-ترجم", "-كت", "-لغز"],
  other: ["-نقاطي", "-المتصدرين", "-تحويل", "-ايقاف", "-تصويت", "-المتجر", "-اشتري", "-اضافة_نقاط", "-خصم_نقاط"],
};
const fmt = (a) => a.map((x) => `\`${x}\``).join(" ");
const gamesListEmbed = () => emb("🎮 الألعاب", `اكتب الأمر (يبدأ بـ **-**) واسم اللعبة، مثل \`-سريع\`\n\n**👥 ألعاب جماعية**\n${fmt(LIST.group)}\n\n**🎯 ألعاب فردية** (أول واحد يجاوب يفوز)\n${fmt(LIST.solo)}\n\n**⚙️ أوامر أخرى**\n${fmt(LIST.other)}\n\n💡 كل فوز يعطيك نقاط، وتشتري فيها من \`-المتجر\``);

// ======================= الموزّع =======================
const GROUP = { "-xo": gameXO, "-استغماية": gameHide, "-كراسي": gameChairs, "-حجرة": gameRPS, "-قنبلة": gameBomb, "-اربعة": gameConnect, "-مافيا": gameMafia, "-برا_السالفة": gameBara, "-روليت": gameRoulette, "-تقسيم_فرق": gameTeams, "-سلسلة": gameChain, "-نرد": gameDice };

async function onMessage(m) {
  if (m.author.bot || !m.guild || m.channel.type !== ChannelType.GuildText || !m.content) return;
  if (!(await ctx.allowChannel(m))) return;
  const text = m.content.trim(); const s = sessions.get(m.channel.id);

  // ردود داخل لعبة شغالة
  if (s && !text.startsWith("-")) {
    if (s.onMessage) { if (await s.onMessage(m)) return; }
    if (s.type === "guess") return void guessNumber(m, s, text);
    if (s.type === "text") {
      const g = s.g; let ok = false;
      if (g.exact) ok = fold(text) === fold(g.answers[0]) && /^[\d\s\u0660-\u0669-]+$/.test(text.trim());
      else ok = !!g.cmp && text.length <= 80 && g.cmp(text, g.answers);
      if (ok) {
        clearTimeout(s.timer); sessions.delete(m.channel.id); const p = addPts(m.author.id, s.pts);
        return void m.reply({ embeds: [emb("🏆 لدينا فائز!", `${m.author} جاوب أول واحد!\nالإجابة: **${g.display}**\n+${s.pts} ravs (رصيدك ${p})`)], allowedMentions: { users: [m.author.id], repliedUser: false } }).catch(() => {});
      }
    }
    return;
  }
  if (!text.startsWith("-")) return;

  const sp = text.indexOf(" "); let cmd = (sp === -1 ? text : text.slice(0, sp)).toLowerCase(); const args = sp === -1 ? "" : text.slice(sp + 1);
  cmd = ALIASES[cmd] || cmd;
  const reply = (c) => m.reply({ content: c, allowedMentions: { repliedUser: false } }).catch(() => {});

  if (cmd === "-العاب") return void m.channel.send({ embeds: [gamesListEmbed()] });
  if (cmd === "-نقاطي") return void cmdPoints(m);
  if (cmd === "-المتصدرين") return void cmdTop(m);
  if (cmd === "-تحويل") return void cmdTransfer(m, args);
  if (cmd === "-المتجر") return void cmdStore(m);
  if (cmd === "-اشتري") return void cmdBuy(m, args);
  if (cmd === "-اضافة_نقاط") return void cmdAdjust(m, args, 1);
  if (cmd === "-خصم_نقاط") return void cmdAdjust(m, args, -1);
  if (cmd === "-ايقاف") return void cmdStop(m);
  if (cmd === "-تصويت") return void cmdPoll(m, args);

  const isText = !!TEXT_CMDS[cmd]; const isGroup = !!GROUP[cmd]; const isOther = cmd === "-خمن" || cmd === "-فعالية";
  if (!isText && !isGroup && !isOther) return;
  if (busy(m.channel.id)) return void reply("⏳ فيه لعبة شغالة في هالروم، انتظر تخلص أو اكتب `-ايقاف`.");
  try {
    if (isText) return void (await startText(m, cmd));
    if (cmd === "-خمن") return void (await startGuess(m));
    if (cmd === "-فعالية") return void (await gameEvent(m, args));
    await GROUP[cmd](m);
  } catch (e) {
    console.error(`خطأ لعبة ${cmd}:`, e);
    release(m); m.channel.send("⚠️ صار خطأ في اللعبة وتم إيقافها.").catch(() => {});
  }
}

async function onInteraction(i) {
  try {
    if (!i.customId?.startsWith("mg:")) return;
    if (i.guild && !(await ctx.allowChannel({ guild: i.guild, channel: i.channel, fromInteraction: true }))) return;
    const h = i.isButton() ? ctx.buttons.get(i.customId) : i.isStringSelectMenu() ? ctx.selects.get(i.customId) : null;
    if (!h) { if (i.isRepliable() && !i.replied) await i.reply({ content: "انتهت صلاحية هذا الزر.", flags: EPH }).catch(() => {}); return; }
    await h(i);
  } catch (e) {
    console.error("خطأ تفاعل الألعاب:", e);
    if (i.isRepliable() && !i.replied && !i.deferred) i.reply({ content: "صار خطأ ❌", flags: EPH }).catch(() => {});
  }
}

function init(client, opts) {
  POINTS_FILE = path.join(opts.dataDir, "points.json"); loadDb();
  ctx = { ...opts, buttons: new Map(), selects: new Map() };
  client.on(Events.MessageCreate, (m) => onMessage(m).catch((e) => console.error("خطأ ألعاب:", e)));
  client.on(Events.InteractionCreate, onInteraction);
  console.log("🎮 تم تحميل الألعاب الجديدة.");
}

module.exports = { init, busy, getPts, addPts, flush, purchase, gift, getBuys, findCode, top, _t: { getCtx: () => ctx, sessions, getPts, xoWinner, c4Win, TEXT_GAMES, fold, TEXT_CMDS, ALIASES, GROUP, LIST, topOf, shuffleWord } };
