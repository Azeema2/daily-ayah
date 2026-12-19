import axios from "axios";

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
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export default async function handler(req, res) {
  // A notification links to /?ayah=N so the page shows the ayah it previewed.
  const requested = parseInt(req.query?.ayah, 10);
  const ayahNumber =
    requested >= 1 && requested <= 6236
      ? requested
      : Math.floor(Math.random() * 6236) + 1;

  const editions = "quran-uthmani,ar.muyassar,en.asad";

  try {
    const response = await axios.get(
      `https://api.alquran.cloud/v1/ayah/${ayahNumber}/editions/${editions}`
    );

    const data = response.data.data;

    res.status(200).json({
      arabicText: data[0].text,
      tafsirAr: data[1].text,
      tafsirEn: data[2].text,
      surahName: data[0].surah.englishName,
      surahNameAr: data[0].surah.name,
      ayahInSurah: data[0].numberInSurah,
      surahNumber: data[0].surah.number,
      ayahNumber,
      reciters: RECITERS,
      dateStr: getFormattedDate(),
    });
  } catch (error) {
    res.status(500).json({
      error: "Could not load ayah",
    });
  }
}