import { useId, useRef } from "react";
import { X } from "lucide-react";
import { RequirementRichText } from "../animation-book/components/RequirementRichText";
import { EMPTY_RICH_TEXT, type AudioRequirement } from "./notes";

interface Props {
  label: string;
  english?: string;
  value: AudioRequirement;
  onChange: (value?: AudioRequirement) => void;
}

export function AudioRequirementEditor({ label, english, value, onChange }: Props) {
  const id = useId();
  const script = useRef<HTMLTextAreaElement>(null);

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
