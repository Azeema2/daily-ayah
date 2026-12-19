import { useState, useEffect } from "react";
import "./App.css";
import NotificationToggle from "./NotificationToggle.jsx";

const API_URL = "/api/daily-ayah";

const GeometricWatermark = () => (
  <svg
    className="geometric-watermark"
    width="340"
    height="340"
    viewBox="0 0 340 340"
  >
    <g stroke="#C9A84C" strokeWidth="1" fill="none">
      <polygon points="170,20 270,70 320,170 270,270 170,320 70,270 20,170 70,70" />
      <polygon points="170,55 200,130 280,130 218,178 242,255 170,210 98,255 122,178 60,130 140,130" />
      <circle cx="170" cy="170" r="45" />
      <circle cx="170" cy="170" r="75" />
      <circle cx="170" cy="170" r="110" />
      <line x1="170" y1="20" x2="170" y2="320" />
      <line x1="20" y1="170" x2="320" y2="170" />
      <line x1="70" y1="70" x2="270" y2="270" />
      <line x1="270" y1="70" x2="70" y2="270" />
    </g>
  </svg>
);

const Spinner = () => (
  <div className="spinner-wrap">
    <div className="spinner" />
    <p className="muted">Loading today's ayah…</p>
  </div>
);

export default function App() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedReciter, setSelectedReciter] = useState("");
  const [showTafsir, setShowTafsir] = useState(false);
  const [tafsirLang, setTafsirLang] = useState("en");
  const [audioPlaying, setAudioPlaying] = useState(false);

  useEffect(() => {
    const ayahParam = new URLSearchParams(window.location.search).get("ayah");
    fetch(ayahParam ? `${API_URL}?ayah=${encodeURIComponent(ayahParam)}` : API_URL)
      .then((r) => {
        if (!r.ok) throw new Error("Request failed");
        return r.json();
      })
      .then((json) => {
        setData(json);
        setSelectedReciter(json.reciters[0].id);
        setLoading(false);
      })
      .catch(() => {
        setError("Could not load today's ayah. Please try again.");
        setLoading(false);
      });
  }, []);

  const audioUrl = data
    ? `https://cdn.islamic.network/quran/audio/128/${selectedReciter}/${data.ayahNumber}.mp3`
    : "";

  return (
    <div className="page">
      {/* Header */}
      <div className="header">
        <span className="badge">✦ آية اليوم ✦</span>
        <h1 className="title">
          Your <span className="gold">Daily Ayah</span>
        </h1>
        {data && <p className="muted date-text">{data.dateStr}</p>}
      </div>

      {/* Main Card */}
      <div className="card">
        <GeometricWatermark />

        {loading && <Spinner />}

        {error && <p className="error-text">⚠ {error}</p>}

        {data && !loading && (
          <>
            {/* Surah badge */}
            <div className="surah-badge-wrap">
              <span className="surah-badge">
                <span className="surah-name-ar">{data.surahNameAr}</span>
                <span className="muted">·</span>
                <span className="surah-name-en">{data.surahName}</span>
                <span className="muted">·</span>
                <span className="muted">Ayah {data.ayahInSurah}</span>
              </span>
            </div>

            {/* Arabic ayah */}
            <div className="ayah-wrap">
              <p className="ayah-arabic">{data.arabicText}</p>
            </div>

            <div className="divider" />

            {/* Audio */}
            <div className="audio-section">
              <p className="muted section-label">♪ Listen</p>
              <div className="audio-controls">
                <div className="reciter-select-wrap">
                  <select
                    className="reciter-select"
                    value={selectedReciter}
                    onChange={(e) => {
                      setSelectedReciter(e.target.value);
                      setAudioPlaying(false);
                    }}
                  >
                    {data.reciters.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <span className="select-arrow">▾</span>
                </div>
                <button
                  className="play-btn"
                  onClick={() => setAudioPlaying(!audioPlaying)}
                >
                  {audioPlaying ? "⏸ Pause" : "▶ Play"}
                </button>
              </div>
              {audioPlaying && (
                <audio
                  key={`${selectedReciter}-${data.ayahNumber}`}
                  autoPlay
                  controls
                  onEnded={() => setAudioPlaying(false)}
                  className="audio-player"
                  src={audioUrl}
                />
              )}
            </div>

            {/* Tafsir */}
            <button
              className="tafsir-toggle"
              onClick={() => setShowTafsir(!showTafsir)}
            >
              {showTafsir ? "▲ Hide Tafsir" : "▼ Show Tafsir (التفسير)"}
            </button>

            {showTafsir && (
              <div className="tafsir-content">
                <div className="lang-tabs">
                  <button
                    className={`lang-tab ${tafsirLang === "en" ? "active" : ""}`}
                    onClick={() => setTafsirLang("en")}
                  >
                    English
                  </button>
                  <button
                    className={`lang-tab ${tafsirLang === "ar" ? "active" : ""}`}
                    onClick={() => setTafsirLang("ar")}
                  >
                    العربية
                  </button>
                </div>
                <div className={`tafsir-box ${tafsirLang === "ar" ? "rtl" : ""}`}>
                  {tafsirLang === "en" ? data.tafsirEn : data.tafsirAr}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <NotificationToggle />

      <p className="muted footer-text">
        A new ayah awaits you tomorrow. <br />
        <span className="gold">Return each day for guidance.</span>
      </p>
    </div>
  );
}
