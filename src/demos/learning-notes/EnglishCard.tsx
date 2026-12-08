import { Plus, X } from "lucide-react";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { AudioRequirementEditor, type AudioUploadOptions } from "./AudioRequirementEditor";
import { NoteAudioPlayer } from "./NoteMedia";
import { photoUrl, type NoteEntry } from "./notes";

interface CardProps {
  type: "word-card" | "sentence-card";
  entry: NoteEntry;
  label: string;
  photoEditor?: ReactNode;
  audioUpload?: AudioUploadOptions;
  onEdit?: (changes: Partial<Pick<NoteEntry, "word" | "meaning" | "photo" | "audio">>) => void;
}

export function EnglishCard({ type, entry, label, photoEditor, audioUpload, onEdit }: CardProps) {
  const root = useRef<HTMLDivElement>(null);
  const sentence = type === "sentence-card";
  const english = entry.word?.trim() ?? "";
  const canAddMeaning = entry.meaning === undefined;
  const canAddPhoto = !sentence && !entry.photo;
  const nextFocus = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (nextFocus.current) {
      root.current?.querySelector<HTMLElement>(nextFocus.current)?.focus();
      nextFocus.current = null;
    }
  }, [entry]);

  if (!onEdit && !audioUpload && !english) return null;

  function focusField(selector: string) {
    nextFocus.current = selector;
  }

  function field(name: "word" | "meaning") {
    const value = entry[name] ?? "";
    const title = name === "meaning" ? "解释" : sentence ? "英文句型" : "英文单词";
    return onEdit ? (
      <textarea className={`ln-card-${name}`} rows={1} value={value} lang={name === "word" ? "en" : "zh"}
        data-note-entry-focus={name === "word" || undefined} aria-label={`${label} ${title}`}
        placeholder={name === "meaning" ? "请输入解释" : sentence ? "请输入句子" : "请输入单词"} onChange={(event) => {
          const text = event.target.value;
          if (name === "word" && !sentence && entry.audio && !entry.audio.scriptEdited && entry.audio.script === english) {
            onEdit({ word: text, audio: { ...entry.audio, script: text.trim() } });
          } else {
            onEdit({ [name]: text });
          }
        }} />
    ) : <p className={`ln-card-${name}`} lang={name === "word" ? "en" : "zh"}>{value}</p>;
  }

  const photo = !sentence && (photoEditor ?? (entry.photo?.source &&
    <img className="ln-card-photo" src={photoUrl(entry.photo.source)} alt={entry.photo.name || english} />));
  return (
    <div ref={root} className="ln-english-card" data-type={type} data-editing={onEdit ? true : undefined} data-production={Boolean(audioUpload) || undefined}>
      {photo}
      <div className="ln-card-copy">
        {field("word")}
        {onEdit && !canAddMeaning ? (
          <div className="ln-card-translation">
            {field("meaning")}
            <button type="button" className="ln-icon-button ln-vocabulary-remove" aria-label={`移除${label}解释`} title="移除解释" onClick={() => {
              onEdit({ meaning: undefined });
              focusField("[data-add-meaning]");
            }}><X size={14} aria-hidden="true" /></button>
          </div>
        ) : entry.meaning?.trim() && field("meaning")}
      </div>
      {entry.audio && (onEdit || audioUpload ? <AudioRequirementEditor label={label} english={sentence ? english : undefined}
        value={entry.audio} upload={audioUpload} onChange={onEdit && ((audio) => {
          onEdit({ audio });
          if (!audio) focusField("[data-add-audio]");
        })} /> : entry.audio.file && <NoteAudioPlayer file={entry.audio.file} label={english} />)}
      {onEdit && (canAddMeaning || canAddPhoto || !entry.audio) && (
        <div className="ln-vocabulary-add-fields ln-card-add-fields" role="group" aria-label={`${label}的可选字段`}>
          {canAddMeaning && (
            <button type="button" className="ln-button" data-add-meaning aria-label={`添加${label}解释`} onClick={() => {
              onEdit({ meaning: "" });
              focusField(".ln-card-meaning");
            }}><Plus size={14} aria-hidden="true" />解释</button>
          )}
          {canAddPhoto && (
            <button type="button" className="ln-button" aria-label={`添加${label}配图`} onClick={() => {
              onEdit({ photo: { requirement: "" } });
              focusField(".ln-photo-requirement-input");
            }}><Plus size={14} aria-hidden="true" />配图</button>
          )}
          {!entry.audio && <button type="button" className="ln-button" data-add-audio aria-label={`添加${label}音频需求`} onClick={() => {
            onEdit({ audio: { script: sentence ? "" : english } });
            focusField(".ln-card-audio-script");
          }}><Plus size={14} aria-hidden="true" />音频</button>}
        </div>
      )}
    </div>
  );
}
