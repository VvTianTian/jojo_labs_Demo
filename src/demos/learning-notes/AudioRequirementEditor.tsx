import { useId, useRef } from "react";
import { Paperclip, Trash2, X } from "lucide-react";
import { RequirementRichText, RichTextPreview } from "../animation-book/components/RequirementRichText";
import { NoteAudioPlayer, NoteMediaUpload } from "./NoteMedia";
import { NoteMediaName } from "./NoteMediaName";
import { EMPTY_RICH_TEXT, type AudioRequirement } from "./notes";

export interface AudioUploadOptions {
  suggestedName: string;
  onFileChange: (file?: File) => void;
}

interface Props {
  label: string;
  english?: string;
  value: AudioRequirement;
  onChange?: (value?: AudioRequirement) => void;
  upload?: AudioUploadOptions;
}

export function AudioRequirementEditor({ label, english, value, onChange, upload }: Props) {
  const id = useId();
  const script = useRef<HTMLTextAreaElement>(null);
  const attachment = useRef<HTMLDivElement>(null);

  if (!onChange) return <div className="ln-card-audio" role="group" aria-label={`${label}音频`}>
    <span className="ln-card-audio-title">音频</span>
    <div className="ln-card-audio-fields">
      {upload && <div ref={attachment} className="ln-audio-attachment">
        {value.file ? <div className="ln-audio-file">
          <NoteAudioPlayer key={`${value.file.name}-${value.file.lastModified}`} file={value.file} label={label} compact />
          <div className="ln-file-details">
            <Paperclip size={16} aria-hidden="true" />
            <span title={value.file.name}>{value.file.name}</span>
            <button type="button" className="ln-icon-button ln-remove ln-audio-delete" aria-label={`删除${label}音频文件`} title="删除音频文件"
              onClick={(event) => {
                upload.onFileChange();
                if (event.detail === 0) requestAnimationFrame(() => attachment.current?.querySelector<HTMLButtonElement>(".ln-media-drop")?.focus());
              }}><Trash2 size={15} aria-hidden="true" /></button>
          </div>
        </div> : <NoteMediaUpload kind="音频" label={label} onUpload={upload.onFileChange} />}
        <NoteMediaName kind="音频" name={upload.suggestedName} />
      </div>}
      <div className="ln-card-audio-row"><span>需求</span><p className="ln-media-requirement-copy">{value.script || "未填写"}</p></div>
      {value.supplement?.text && <div className="ln-card-audio-row"><span>补充</span>
        <div className="ln-media-requirement-copy"><RichTextPreview value={value.supplement} /></div>
      </div>}
    </div>
  </div>;

  return <div className="ln-card-audio" role="group" aria-label={`${label}音频`}>
    <span className="ln-card-audio-title">音频</span>
    <div className="ln-card-audio-fields">
      <div className="ln-card-audio-row">
        <label htmlFor={id}>需求</label>
        <textarea id={id} ref={script} rows={1} className="ln-card-audio-script"
          aria-label={`${label}音频需求`} placeholder="请输入内容" value={value.script}
          onChange={(event) => onChange({ ...value, script: event.target.value, scriptEdited: english === undefined || undefined })} />
        {english !== undefined && <button type="button" className="ln-button ln-card-fill" disabled={!english}
          onClick={() => { onChange({ ...value, script: english }); script.current?.focus(); }}>快捷填入</button>}
      </div>
      <div className="ln-card-audio-row">
        <span>补充</span>
        <RequirementRichText basicToolbar value={value.supplement ?? EMPTY_RICH_TEXT}
          fieldLabel={`${label}音频补充`} placeholder="请输入内容" onChange={(supplement) => onChange({ ...value, supplement })} />
      </div>
    </div>
    <button type="button" className="ln-icon-button ln-card-audio-remove" aria-label={`移除${label}音频`}
      title="移除音频" onClick={() => onChange(undefined)}><X size={14} /></button>
  </div>;
}
