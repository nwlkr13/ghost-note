import { useEffect, useRef, useState } from "react";
import * as audio from "../audio/engine.js";

const btn = {
  background: "transparent",
  border: "1px solid #222",
  color: "#bbb",
  fontFamily: "'Courier New', monospace",
  fontSize: 10,
  letterSpacing: "0.16em",
  padding: "8px 10px",
  cursor: "pointer",
  minHeight: 44,
};

export default function PlayDeck({ kit }) {
  const pieces = audio.piecesOf(kit);
  const [error, setError] = useState("");
  const [track, setTrack] = useState(null);
  const [bpm, setBpm] = useState(100);
  const [metro, setMetro] = useState(false);
  const [take, setTake] = useState("");
  const [recording, setRecording] = useState(false);
  const [over, setOver] = useState(false);
  const taps = useRef([]);
  const recorder = useRef(null);
  const takeAudio = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    const onKey = (event) => {
      const tag = event.target && event.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const hit = audio.keyForCode(event.code, audio.piecesOf(kit));
      if (!hit) return;
      event.preventDefault();
      const velocity = event.shiftKey ? 1 : event.altKey ? 0.45 : 0.84;
      if (hit.choke) {
        audio.chokeAll();
        return;
      }
      audio.trigger(kit, hit, velocity).catch((err) => setError(messageFor(err)));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [kit]);

  useEffect(() => {
    if (!track || !track.playing) return undefined;
    const id = window.setInterval(() => {
      const next = audio.trackState();
      if (next) setTrack(next);
    }, 200);
    return () => window.clearInterval(id);
  }, [track && track.playing]);

  useEffect(() => () => {
    audio.stopMetronome();
    if (recorder.current && recorder.current.state === "recording") recorder.current.stop();
  }, []);

  async function hit(piece, velocity) {
    setError("");
    try {
      await audio.trigger(kit, piece, velocity);
    } catch (err) {
      setError(messageFor(err));
    }
  }

  async function takeFile(file) {
    if (!file) return;
    setError("");
    try {
      const info = await audio.loadTrack(file);
      setTrack(info);
      const bpmGuess = await guessFromFile(file);
      if (bpmGuess) setBpm(bpmGuess);
    } catch (err) {
      setTrack(null);
      setError(messageFor(err));
    }
  }

  function tap() {
    const now = performance.now();
    taps.current = taps.current.filter((t) => now - t < 2500).concat(now);
    if (taps.current.length >= 2) {
      const gaps = [];
      for (let i = 1; i < taps.current.length; i++) gaps.push(taps.current[i] - taps.current[i - 1]);
      const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
      setBpm(Math.round(60000 / avg));
    }
  }

  function toggleMetro() {
    const next = !metro;
    setMetro(next);
    if (next) {
      audio.resume().then(() => audio.startMetronome(bpm)).catch((err) => setError(messageFor(err)));
    } else {
      audio.stopMetronome();
    }
  }

  function toggleRecord() {
    if (recording && recorder.current) {
      recorder.current.stop();
      setRecording(false);
      return;
    }
    const stream = audio.recorderStream();
    if (!stream || typeof MediaRecorder === "undefined") {
      setError("RECORDING IS NOT AVAILABLE IN THIS BROWSER.");
      return;
    }
    const mime = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "";
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const chunks = [];
    rec.ondataavailable = (event) => {
      if (event.data && event.data.size) chunks.push(event.data);
    };
    rec.onstop = () => {
      if (take) URL.revokeObjectURL(take);
      setTake(URL.createObjectURL(new Blob(chunks, { type: rec.mimeType || "audio/webm" })));
    };
    rec.start();
    recorder.current = rec;
    setRecording(true);
  }

  const position = track ? track.position : 0;
  const duration = track ? track.duration : 0;

  return (
    <section
      aria-label="Playable kit and play-along"
      style={styles.wrap}
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div style={styles.label}>PLAY  ·  SYNTHESIZED CHARACTER, NOT A RECORDING OF THIS KIT</div>
      <div style={styles.pads}>
        {pieces.map((piece) => (
          <button
            key={piece.key}
            type="button"
            className="gn-btn"
            style={btn}
            aria-label={`${piece.label}, key ${piece.legend}`}
            onClick={() => hit(piece, 0.86)}
          >
            {piece.legend}  {piece.label}
          </button>
        ))}
        <button type="button" className="gn-btn" style={btn} aria-label="Choke cymbals, key X" onClick={() => audio.chokeAll()}>
          X  CHOKE
        </button>
      </div>
      <div style={styles.legend}>
        KEYS  B BASS  S SNARE  1-4 TOMS  H HAT  O OPEN HAT  C CRASH  R RIDE  X CHOKE. SHIFT LOUDER, ALT SOFTER. A QUICK SECOND HIT CHOKES A CYMBAL. CLICK OR TAP THE 3D PIECE.
      </div>

      <div style={styles.label}>PLAY-ALONG  ·  THE FILE STAYS IN THIS BROWSER</div>
      <div
        style={{ ...styles.drop, borderColor: over ? "#c0392b" : "#222" }}
        onDragOver={(event) => { event.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          takeFile(event.dataTransfer.files && event.dataTransfer.files[0]);
        }}
      >
        <label style={styles.fileLabel}>
          CHOOSE MP3, WAV, M4A, OR OGG
          <input
            ref={fileRef}
            className="gn-input"
            type="file"
            accept="audio/mpeg,audio/wav,audio/mp4,audio/ogg,.mp3,.wav,.m4a,.ogg"
            aria-label="Choose a local audio file"
            style={styles.file}
            onChange={(event) => takeFile(event.target.files && event.target.files[0])}
          />
        </label>
        <div style={styles.hint}>OR DROP A FILE HERE</div>
      </div>
      {error ? <div role="alert" style={styles.error}>{error}</div> : null}
      {track ? (
        <>
          <div style={styles.meta}>{track.name}</div>
          <Waveform
            peaks={track.peaks}
            position={position}
            duration={duration}
            loopStart={track.loopStart}
            loopEnd={track.loopEnd}
            loop={track.loop}
            onSeek={(seconds) => setTrack(audio.seekTrack(seconds))}
          />
          <div style={styles.row}>
            <button type="button" className="gn-btn" style={btn} onClick={() => setTrack(track.playing ? audio.pauseTrack() : audio.playTrack())}>
              {track.playing ? "PAUSE" : "PLAY"}
            </button>
            <button type="button" className="gn-btn" style={btn} onClick={() => setTrack(audio.seekTrack(0))}>START</button>
            <button type="button" className="gn-btn" style={btn} onClick={() => setTrack(audio.setLoop(!track.loop, track.loopStart, track.loopEnd))}>
              {track.loop ? "LOOP ON" : "LOOP OFF"}
            </button>
            <button type="button" className="gn-btn" style={btn} onClick={() => setTrack(audio.setLoop(track.loop, position, track.loopEnd))}>MARK IN</button>
            <button type="button" className="gn-btn" style={btn} onClick={() => setTrack(audio.setLoop(track.loop, track.loopStart, position))}>MARK OUT</button>
          </div>
          <label style={styles.sliderLabel}>
            SPEED {track.rate.toFixed(2)}X
            <input
              className="gn-input"
              type="range"
              min="0.5"
              max="1.25"
              step="0.05"
              value={track.rate}
              aria-label="Playback speed"
              onChange={(event) => setTrack(audio.setRate(Number(event.target.value)))}
            />
          </label>
          <label style={styles.sliderLabel}>
            TRACK DELAY {Math.round(track.delay * 1000)} MS
            <input
              className="gn-input"
              type="range"
              min="-150"
              max="250"
              step="5"
              value={Math.round(track.delay * 1000)}
              aria-label="Track delay in milliseconds"
              onChange={(event) => setTrack(audio.setDelay(Number(event.target.value)))}
            />
          </label>
        </>
      ) : null}

      <label style={styles.sliderLabel}>
        KIT VOLUME
        <input className="gn-input" type="range" min="0" max="1" step="0.01" defaultValue="0.85" aria-label="Kit volume" onChange={(event) => audio.setKitVolume(Number(event.target.value))} />
      </label>
      <label style={styles.sliderLabel}>
        TRACK VOLUME
        <input className="gn-input" type="range" min="0" max="1" step="0.01" defaultValue="0.7" aria-label="Track volume" onChange={(event) => audio.setTrackVolume(Number(event.target.value))} />
      </label>

      <div style={styles.row}>
        <label style={styles.sliderLabel}>
          BPM
          <input
            className="gn-input"
            type="number"
            min="40"
            max="240"
            value={bpm}
            aria-label="Metronome tempo"
            onChange={(event) => setBpm(Number(event.target.value) || 100)}
            style={styles.bpm}
          />
        </label>
        <button type="button" className="gn-btn" style={btn} onClick={tap}>TAP</button>
        <button type="button" className="gn-btn" style={btn} onClick={toggleMetro}>{metro ? "METRO OFF" : "METRO ON"}</button>
        <button type="button" className="gn-btn" style={btn} onClick={toggleRecord}>{recording ? "STOP TAKE" : "RECORD TAKE"}</button>
        {take ? <button type="button" className="gn-btn" style={btn} onClick={() => takeAudio.current && takeAudio.current.play()}>PLAY TAKE</button> : null}
      </div>
      <div style={styles.legend}>BPM FROM A FILE IS A GUESS. THE TAKE PLAYS BACK IN THIS BROWSER ONLY.</div>
      {take ? <audio ref={takeAudio} src={take} preload="auto" /> : null}
    </section>
  );
}

function Waveform({ peaks, position, duration, loopStart, loopEnd, loop, onSeek }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !peaks) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#0a0a0a";
    ctx.fillRect(0, 0, w, h);
    if (loop && duration) {
      ctx.fillStyle = "rgba(192,57,43,0.18)";
      ctx.fillRect((loopStart / duration) * w, 0, ((loopEnd - loopStart) / duration) * w, h);
    }
    ctx.fillStyle = "#c0392b";
    peaks.forEach((peak, i) => {
      const x = (i / peaks.length) * w;
      const bh = Math.max(1, peak * (h - 8));
      ctx.fillRect(x, (h - bh) / 2, Math.max(1, w / peaks.length - 1), bh);
    });
    if (duration) {
      ctx.fillStyle = "#e8e0d0";
      ctx.fillRect((position / duration) * w, 0, 1, h);
    }
  }, [peaks, position, duration, loopStart, loopEnd, loop]);

  return (
    <canvas
      ref={ref}
      width={720}
      height={72}
      aria-label="Track waveform. Click to seek."
      style={styles.wave}
      onClick={(event) => {
        if (!duration) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const ratio = (event.clientX - rect.left) / rect.width;
        onSeek(ratio * duration);
      }}
    />
  );
}

async function guessFromFile(file) {
  try {
    const audioCtx = audio.getContext();
    if (!audioCtx) return null;
    const copy = (await file.arrayBuffer()).slice(0);
    const buffer = await audioCtx.decodeAudioData(copy);
    return audio.estimateBpm(buffer);
  } catch {
    return null;
  }
}

function messageFor(err) {
  if (!err) return "COULD NOT PLAY.";
  if (err.code === "NO_WEB_AUDIO") return "THIS BROWSER HAS NO WEB AUDIO.";
  if (err.code === "BAD_TYPE" || err.code === "DECODE") return "COULD NOT READ THAT FILE. USE MP3, WAV, M4A, OR OGG.";
  return "COULD NOT READ THAT FILE. USE MP3, WAV, M4A, OR OGG.";
}

const styles = {
  wrap: {
    display: "flex",
    flexDirection: "column",
    gap: 10,
    borderTop: "1px solid #1a1a1a",
    paddingTop: 16,
  },
  label: { fontSize: 9, letterSpacing: "0.18em", color: "#666" },
  pads: { display: "flex", flexWrap: "wrap", gap: 6 },
  legend: { fontSize: 10, letterSpacing: "0.06em", color: "#555", lineHeight: 1.5 },
  drop: { border: "1px solid #222", padding: 12, display: "flex", flexDirection: "column", gap: 6 },
  fileLabel: { fontSize: 10, letterSpacing: "0.14em", color: "#c0392b", cursor: "pointer" },
  file: { display: "block", marginTop: 8, color: "#888", fontFamily: "'Courier New', monospace" },
  hint: { fontSize: 10, letterSpacing: "0.14em", color: "#555" },
  error: { fontSize: 11, letterSpacing: "0.08em", color: "#c0392b" },
  meta: { fontSize: 11, color: "#aaa", letterSpacing: "0.08em" },
  row: { display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" },
  sliderLabel: { display: "flex", flexDirection: "column", gap: 4, fontSize: 9, letterSpacing: "0.16em", color: "#666" },
  bpm: { width: 72, background: "#0a0a0a", color: "#e8e0d0", border: "1px solid #222", fontFamily: "'Courier New', monospace", padding: "6px 8px" },
  wave: { width: "100%", height: 72, background: "#0a0a0a", cursor: "pointer" },
};
