import { useState, useEffect, useRef } from "react";

const CLIENT_ID = process.env.REACT_APP_JAMENDO_KEY;
const iconMap  = { stress: "😰", baseline: "😐", amusement: "😄", meditation: "🧘" };

function jamendoUrl(tags = "relax meditation calm", search = "") {
  const base = `https://api.jamendo.com/v3.0/tracks/?client_id=${CLIENT_ID}&format=json&limit=20&audioformat=mp32&order=popularity_total`;
  if (search) return `${base}&namesearch=${encodeURIComponent(search)}`;
  return `${base}&tags=${encodeURIComponent(tags)}`;
}

const MOODS = [
  { icon: iconMap["baseline"], label: "Baseline", tags: "electronic ambient instrumental", emotion: "baseline"},
  { icon: iconMap["stress"], label: "Stress", tags: "lofi chill relax", emotion: "stress"},
  { icon: iconMap["amusement"], label: "Amusement", tags: "pop upbeat dance party", emotion: "amusement"},
  { icon: iconMap["meditation"], label: "Meditation", tags: "world ethnic spiritual", emotion: "meditation"},
];

export default function MusicPlayer({ emotion }) {
  const [tracks, setTracks]             = useState([]);
  const [currentIdx, setCurrentIdx]     = useState(0);
  const [playing, setPlaying]           = useState(false);
  const [progress, setProgress]         = useState(0);
  const [duration, setDuration]         = useState(0);
  const [autoTriggered, setAutoTriggered] = useState(false);
  const [loading, setLoading]           = useState(true);
  const [userInteracted, setUserInteracted] = useState(false);
  const [pendingPlay, setPendingPlay]   = useState(false);
  const [showPlaylist, setShowPlaylist] = useState(false);
  const [search, setSearch]             = useState("");
  const [activeMood, setActiveMood]     = useState(0);
  const audioRef       = useRef(null);
  const prevEmotionRef = useRef(null);

  // Track first user interaction
  useEffect(() => {
    const handler = () => setUserInteracted(true);
    window.addEventListener("click", handler, { once: true });
    window.addEventListener("keydown", handler, { once: true });
    return () => {
      window.removeEventListener("click", handler);
      window.removeEventListener("keydown", handler);
    };
  }, []);

  // Fetch tracks by tags or search
  function fetchTracks(tags, searchTerm = "") {
    setLoading(true);
    fetch(jamendoUrl(tags, searchTerm))
      .then((r) => r.json())
      .then((data) => { setTracks(data.results || []); setCurrentIdx(0); setLoading(false); })
      .catch(() => setLoading(false));
  }

  // Load matching playlist on mount
  useEffect(() => {
    const initialEmotion = emotion?.toLowerCase();
    const moodIdx = MOODS.findIndex((m) => m.emotion === initialEmotion);
    const idx = moodIdx !== -1 ? moodIdx : 0;
    setActiveMood(idx);
    fetchTracks(MOODS[idx].tags);
  // eslint-disable-next-line
  }, []);

  function handleMood(idx) {
    setActiveMood(idx);
    setSearch("");
    fetchTracks(MOODS[idx].tags);
  }

  function handleSearch(e) {
    e.preventDefault();
    if (search.trim()) fetchTracks("", search.trim());
  }

  const currentTrack = tracks[currentIdx];

  // Auto-switch playlist when emotion changes from pi prediction
  useEffect(() => {
    if (!emotion) return;
    const moodIdx = MOODS.findIndex((m) => m.emotion === emotion.toLowerCase());
    if (moodIdx !== -1 && moodIdx !== activeMood) {
      setActiveMood(moodIdx);
      setSearch("");
      fetchTracks(MOODS[moodIdx].tags);
    }
  // eslint-disable-next-line
  }, [emotion]);

  // Auto-play when emotion changes
  useEffect(() => {
    if (!currentTrack) return;
    const prev = prevEmotionRef.current;
    const emotionChanged = emotion && emotion !== prev;

    if (emotionChanged) {
      if (userInteracted) {
        audioRef.current?.play().catch(() => {});
        setPlaying(true);
      } else {
        setPendingPlay(true);
      }
      setAutoTriggered(true);
    }
    prevEmotionRef.current = emotion;
  }, [emotion, currentTrack, userInteracted]);

  // Play pending once user interacts
  useEffect(() => {
    if (userInteracted && pendingPlay && currentTrack) {
      audioRef.current?.play().catch(() => {});
      setPlaying(true);
      setPendingPlay(false);
    }
  }, [userInteracted, pendingPlay, currentTrack]);

  // When a new playlist loads while playing, resume on the new first track
  useEffect(() => {
    if (!currentTrack || !playing) return;
    const audio = audioRef.current;
    if (!audio) return;
    const timer = setTimeout(() => {
      if (audio.paused) audio.play().catch(() => {});
    }, 100);
    return () => clearTimeout(timer);
  }, [currentTrack, playing]);

  // Audio events
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => setProgress(audio.currentTime);
    const onMeta = () => setDuration(audio.duration);
    const onEnd  = () => handleNext();
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("ended", onEnd);
    return () => {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("ended", onEnd);
    };
  });

  function togglePlay() {
    if (!audioRef.current) return;
    if (playing) { audioRef.current.pause(); setPlaying(false); }
    else { audioRef.current.play().catch(() => {}); setPlaying(true); }
  }

  function handleNext() {
    const next = (currentIdx + 1) % tracks.length;
    setCurrentIdx(next); setProgress(0);
    if (playing) setTimeout(() => audioRef.current?.play().catch(() => {}), 100);
  }

  function handlePrev() {
    const prev = (currentIdx - 1 + tracks.length) % tracks.length;
    setCurrentIdx(prev); setProgress(0);
    if (playing) setTimeout(() => audioRef.current?.play().catch(() => {}), 100);
  }

  function pickTrack(idx) {
    setCurrentIdx(idx); setProgress(0); setShowPlaylist(false);
    setTimeout(() => { audioRef.current?.play().catch(() => {}); setPlaying(true); }, 100);
  }

  function handleSeek(e) {
    const val = parseFloat(e.target.value);
    if (audioRef.current) audioRef.current.currentTime = val;
    setProgress(val);
  }

  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const emotionColor = { baseline: "#3b82f6", stress: "#ef4444", amusement: "#22c55e", meditation: "#a855f7" }[emotion?.toLowerCase()] || "var(--green)";
  const currentMoodLabel = MOODS[activeMood]?.label || "Music";

  return (
    <div className="music-player card" style={emotion ? { borderColor: `${emotionColor}40`, boxShadow: `0 0 20px ${emotionColor}20` } : {}}>
      <div className="player-header">
        <p className="card-label">
          <span className="mood-icon">{MOODS[activeMood]?.icon}</span>
          <span className="mood-text">{currentMoodLabel}</span>
        </p>
        <button className="playlist-toggle" onClick={() => setShowPlaylist((v) => !v)}>
          {showPlaylist ? "▲ Hide" : "♫ Browse"}
        </button>
        {autoTriggered && <span className="auto-badge">Jamendo ● Auto Playing</span>}
      </div>

      {/* Browse / Search panel */}
      {showPlaylist && (
        <div className="playlist-panel">
          <div className="mood-tabs">
            {MOODS.map((m, i) => (
              <button key={i} className={`mood-tab${activeMood === i ? " active" : ""}`} onClick={() => handleMood(i)}>
                {m.label}
              </button>
            ))}
          </div>
          <form className="search-form" onSubmit={handleSearch}>
            <input className="search-input" placeholder="Search any song or artist…" value={search} onChange={(e) => setSearch(e.target.value)} />
            <button className="search-btn" type="submit">🔍</button>
          </form>
          <div className="track-list">
            {loading ? (
              <div className="skeleton" style={{ height: 80 }} />
            ) : tracks.length === 0 ? (
              <p style={{ color: "var(--muted)", fontSize: 12, padding: "8px 0" }}>No results found.</p>
            ) : tracks.map((t, i) => (
              <div key={t.id} className={`track-row${i === currentIdx ? " active" : ""}`} onClick={() => pickTrack(i)}>
                <img src={t.album_image || t.image} alt={t.name} className="track-row-img" onError={(e) => { e.target.src = "https://placehold.co/36x36/0f172a/22c55e?text=♪"; }} />
                <div className="track-row-info">
                  <span className="track-row-name">{t.name}</span>
                  <span className="track-row-artist">{t.artist_name}</span>
                </div>
                {i === currentIdx && playing && <span className="track-row-playing">▶</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Now Playing */}
      {loading && !showPlaylist ? (
        <div className="skeleton" style={{ height: 120 }} />
      ) : !currentTrack ? (
        <p style={{ color: "var(--muted)", fontSize: 13 }}>No tracks available. Check your Jamendo API key.</p>
      ) : (
        <>
          <div className="player-top">
            <div className="album-art-wrap">
              <img src={currentTrack.album_image || currentTrack.image} alt={currentTrack.name} className="album-art" onError={(e) => { e.target.src = "https://placehold.co/80x80/0f172a/22c55e?text=♪"; }} />
              {playing && <div className="album-pulse" />}
            </div>
            <div className="track-info">
              <span className="track-genre">NOW PLAYING</span>
              <span className="track-name">{currentTrack.name}</span>
              <span className="track-artist">{currentTrack.artist_name}</span>
            </div>
          </div>

          <div className="progress-wrap">
            <span className="progress-time">{fmt(progress)}</span>
            <input type="range" className="progress-bar" min={0} max={duration || 100} value={progress} onChange={handleSeek} />
            <span className="progress-time">{fmt(duration)}</span>
          </div>

          <div className="player-controls">
            <button className="ctrl-btn" onClick={handlePrev}>⏮</button>
            <button className="ctrl-btn play-btn" onClick={togglePlay}>{playing ? "⏸" : "▶"}</button>
            <button className="ctrl-btn" onClick={handleNext}>⏭</button>
          </div>

          {pendingPlay && !userInteracted && (
            <p className="player-hint">⚠ Click anywhere to enable auto-play</p>
          )}

          <audio ref={audioRef} src={currentTrack.audio} preload="metadata" />
        </>
      )}
    </div>
  );
}
