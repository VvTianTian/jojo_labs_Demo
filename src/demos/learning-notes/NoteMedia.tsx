import { useEffect, useRef, useState, type CSSProperties, type SyntheticEvent } from "react";
import { Inbox, Pause, Play } from "lucide-react";
import { compressImage } from "../picture-book-editor/utils/imageCompress";
import { NoteMediaName } from "./NoteMediaName";
import type { NoteEntry } from "./notes";

type Photo = NonNullable<NoteEntry["photo"]>;
const imageTypes = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const audioExtensions = ".mp3,.wav,.m4a,.aac,.ogg,.oga,.flac,.opus,.webm";

type UploadProps =
  | { label: string; kind: "图片"; suggestedName: string; onUpload: (photo: Pick<Photo, "name" | "source">, fromKeyboard: boolean) => void }
  | { label: string; kind: "音频"; onUpload: (file: File) => void };

export function NoteMediaUpload(props: UploadProps) {
  const { kind, label } = props;
  const input = useRef<HTMLInputElement>(null);
  const keyboardSelection = useRef(false);
  const uploading = useRef(false);
  const uploadVersion = useRef(0);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => { uploadVersion.current += 1; }, []);

  async function upload(file: File, fromKeyboard = false) {
    if (uploading.current) return;
    setError("");
    if (props.kind === "音频") {
      const extension = `.${file.name.split(".").at(-1)?.toLowerCase()}`;
      const genericType = !file.type || file.type === "application/octet-stream" || file.type === "video/webm";
      if (!file.size || !(file.type.startsWith("audio/") || (genericType && audioExtensions.split(",").includes(extension)))) {
        setError("请选择有效的音频文件。");
        return;
      }
      props.onUpload(file);
      return;
    }
    if (file.type && !imageTypes.includes(file.type)) {
      setError("请选择 PNG、JPEG、WebP 或 GIF 图片。");
      return;
    }
    uploading.current = true;
    const version = ++uploadVersion.current;
    setBusy(true);
    try {
      const source = await compressImage(file);
      if (version === uploadVersion.current) props.onUpload({ source, name: file.name }, fromKeyboard);
    } catch {
      if (version === uploadVersion.current) setError("图片读取失败，请重新选择。");
    } finally {
      uploading.current = false;
      if (version === uploadVersion.current) setBusy(false);
    }
  }

  return <div className="ln-media-upload" data-kind={kind} data-dragging={dragging || undefined}
    onDragOver={(event) => {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = busy ? "none" : "copy";
      if (!busy) setDragging(true);
    }} onDragLeave={(event) => {
      if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setDragging(false);
    }} onDrop={(event) => {
      event.preventDefault();
      setDragging(false);
      const file = event.dataTransfer.files[0];
      if (file) void upload(file);
    }}>
    <button type="button" className="ln-media-drop" aria-label={`${label}上传${kind}`} aria-busy={busy} disabled={busy}
      onClick={(event) => {
        keyboardSelection.current = event.detail === 0;
        input.current?.click();
      }}>
      <Inbox size={kind === "图片" ? 24 : 16} aria-hidden="true" />
      <span>{busy ? `正在读取${kind}…` : `点击或拖拽${kind}进行上传`}</span>
    </button>
    {props.kind === "图片" && <NoteMediaName kind={kind} name={props.suggestedName} />}
    <input ref={input} type="file" hidden accept={kind === "图片" ? imageTypes.join(",") : `audio/*,${audioExtensions}`} onChange={(event) => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = "";
      if (file) void upload(file, keyboardSelection.current);
    }} />
    {error && <p role="alert" className="ln-error">{error}</p>}
  </div>;
}

function audioTime(seconds: number) {
  const whole = Math.floor(seconds);
  return `${String(Math.floor(whole / 60)).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}`;
}

export function NoteAudioPlayer({ file, label, compact = false }: { file: File; label: string; compact?: boolean }) {
  const player = useRef<HTMLAudioElement>(null);
  const [playback, setPlayback] = useState({ duration: 0, elapsed: 0, playing: false });
  const [error, setError] = useState(false);
  useEffect(() => {
    const audio = player.current!;
    const source = URL.createObjectURL(file);
    audio.src = source;
    audio.load();
    return () => {
      audio.removeAttribute("src");
      audio.load();
      URL.revokeObjectURL(source);
    };
  }, [file, compact]);

  function syncPlayback({ currentTarget: audio }: SyntheticEvent<HTMLAudioElement>) {
    if (!compact) return;
    setPlayback({
      duration: Number.isFinite(audio.duration) ? audio.duration : 0,
      elapsed: audio.currentTime,
      playing: !audio.paused && !audio.ended,
    });
  }

  const { duration, elapsed, playing } = playback;
  const currentTime = audioTime(elapsed);
  const totalTime = audioTime(duration);

  return <>
    <audio ref={player} className={compact ? undefined : "ln-audio-player"} aria-label={`${label}音频播放器`}
      controls={!compact} hidden={compact} preload="metadata" onLoadedMetadata={syncPlayback} onDurationChange={syncPlayback} onTimeUpdate={syncPlayback}
      onPlay={syncPlayback} onPause={syncPlayback} onEnded={syncPlayback} onSeeked={syncPlayback}
      onEmptied={(event) => { if (compact) setError(false); syncPlayback(event); }}
      onError={() => { if (compact) setError(true); }} />
    {compact && <>
      <div className="ln-audio-controls" role="group" aria-label={`${label}音频播放器`}>
        <button type="button" className="ln-icon-button ln-audio-toggle" aria-label={`${playing ? "暂停" : "播放"}${label}音频`}
          disabled={error || duration <= 0} onClick={async () => {
            const audio = player.current;
            if (!audio) return;
            if (!audio.paused) {
              audio.pause();
              return;
            }
            try {
              await audio.play();
            } catch (reason) {
              if (!(reason instanceof DOMException && reason.name === "AbortError")) setError(true);
            }
          }}>
          {playing ? <Pause size={12} fill="currentColor" aria-hidden="true" /> : <Play size={12} fill="currentColor" aria-hidden="true" />}
        </button>
        <input type="range" className="ln-audio-seek" aria-label={`${label}播放进度`} aria-valuetext={`${currentTime} / ${totalTime}`}
          min={0} max={duration} step={0.01} value={Math.min(elapsed, duration)} disabled={error || duration <= 0}
          style={{ "--ln-audio-progress": `${duration > 0 ? Math.min(elapsed / duration, 1) * 100 : 0}%` } as CSSProperties}
          onChange={(event) => {
            if (!player.current) return;
            const elapsed = event.currentTarget.valueAsNumber;
            player.current.currentTime = elapsed;
            setPlayback((current) => ({ ...current, elapsed }));
          }} />
        <span className="ln-audio-time" aria-hidden="true"><span>{currentTime}</span> / {totalTime}</span>
      </div>
      {error && <p className="ln-error" role="alert">此音频无法播放</p>}
    </>}
  </>;
}
