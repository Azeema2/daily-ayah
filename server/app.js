import express from "express";
import cors from "cors";
import axios from "axios";

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());

// --- Available reciters list ---
const RECITERS = [
  { id: "ar.alafasy", name: "Mishary Alafasy" },
  { id: "ar.abdulbasitmurattal", name: "Abdul Basit (Murattal)" },
  { id: "ar.abdullahbasfar", name: "Abdullah Basfar" },
  { id: "ar.minshawi", name: "Mohamed Siddiq Al-Minshawi" },
  { id: "ar.husary", name: "Mahmoud Khalil Al-Husary" },
];

// --- Seed RNG by today's date so the ayah changes once per day, same for everyone ---
function getDailyAyahNumber() {
  const today = new Date();
  const seed =
    today.getFullYear() * 10000 +
    (today.getMonth() + 1) * 100 +
    today.getDate(); // e.g. 20260619
  return (seed % 6236) + 1; // valid ayah numbers are 1–6236
}

function getFormattedDate() {
  const today = new Date();
  return today.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}
const randomAyahNumber = Math.floor(Math.random() * 6236) + 1;
// --- API: GET /api/daily-ayah ---
app.get("/api/daily-ayah", async (req, res) => {
  const ayahNumber = randomAyahNumber; // getDailyAyahNumber(); // Use the seeded daily ayah number
  
  // Combine 3 editions in a single API call:
  // 1. quran-uthmani  -> Arabic ayah text
  // 2. ar.muyassar    -> Arabic tafsir
  // 3. en.asad        -> English translation/tafsir
  const editions = "quran-uthmani,ar.muyassar,en.asad";

  try {
    const response = await axios.get(
      `https://api.alquran.cloud/v1/ayah/${ayahNumber}/editions/${editions}`
    );

    const data = response.data.data;

    res.json({
      arabicText: data[0].text,
      tafsirAr: data[1].text,
      tafsirEn: data[2].text,
      surahName: data[0].surah.englishName,
      surahNameAr: data[0].surah.name,
      ayahInSurah: data[0].numberInSurah,
      surahNumber: data[0].surah.number,
      ayahNumber: ayahNumber,
      reciters: RECITERS,
      dateStr: getFormattedDate(),
    });
  } catch (error) {
    console.error(
      "API Error:",
      error.response?.status,
      error.response?.data || error.message
    );
    res.status(500).json({
      error: "Could not load today's ayah. Please try again later.",
    });
  }
});

app.listen(port, () => {
  console.log(`API server running on http://localhost:${port}`);
});
