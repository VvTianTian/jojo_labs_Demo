import { useId, useRef, useState } from "react";
import { ChevronDown, Eye, Trash2, X } from "lucide-react";
import callout from "./assets/photo-callout.svg";
import divider from "./assets/photo-divider.svg";
import placeholder from "./assets/photo-placeholder.svg";
import { NoteMediaUpload } from "./NoteMedia";
import { NoteMediaName } from "./NoteMediaName";
import { NotePhoto } from "./NotePreview";
import type { NoteEntry } from "./notes";

type Photo = NonNullable<NoteEntry["photo"]>;

export function NotePhotoField({ photo, label, suggestedName, onChange, onRemove }: {
  photo: Photo;
  label: string;
  suggestedName?: string;
  onChange: (change: Partial<Photo>) => void;
  onRemove?: () => void;
}) {
  const production = suggestedName !== undefined;
  const [requirementOpen, setRequirementOpen] = useState(!production || !photo.source);
  const requirementId = useId();
  const previewTitleId = useId();
  const card = useRef<HTMLDivElement>(null);
  const preview = useRef<HTMLDialogElement>(null);

  return (
    <div ref={card} className="ln-inline-photo-card" role="group" aria-label={`${label}配图`}
      data-production={production || undefined} data-has-source={Boolean(photo.source) || undefined}>
      <div className="ln-inline-photo-stage">
        <span className="ln-inline-photo-tag">图片</span>
        {photo.source ? <NotePhoto photo={photo} /> : production ? (
          <NoteMediaUpload kind="图片" label={label} suggestedName={suggestedName} onUpload={(asset, fromKeyboard) => {
            onChange(asset);
            setRequirementOpen(false);
            if (fromKeyboard) requestAnimationFrame(() => card.current?.querySelector<HTMLButtonElement>(".ln-photo-view")?.focus({ preventScroll: true }));
          }} />
        ) : <div className="ln-inline-photo-placeholder"><img src={placeholder} alt="" /></div>}
        {production && photo.source && <>
          <div className="ln-photo-actions" role="group" aria-label="图片操作">
            <button type="button" className="ln-icon-button ln-photo-view" aria-label={`查看${label}图片`} title="查看图片"
              onClick={() => preview.current?.showModal()}><Eye size={15} aria-hidden="true" /></button>
            <img src={divider} alt="" />
            <button type="button" className="ln-icon-button" aria-label={`删除${label}图片文件`} title="删除图片文件" onClick={() => {
              onChange({ source: undefined, name: undefined });
              setRequirementOpen(true);
              requestAnimationFrame(() => card.current?.querySelector<HTMLButtonElement>(".ln-media-drop")?.focus({ preventScroll: true }));
            }}><Trash2 size={14} aria-hidden="true" /></button>
          </div>
          <div className="ln-photo-name-tip">
            <NoteMediaName kind="图片" name={suggestedName} />
            <img src={callout} alt="" />
          </div>
        </>}
        {!production && onRemove && (
          <button type="button" className="ln-icon-button ln-inline-photo-remove" aria-label={`移除${label}配图需求`}
            title="移除配图需求" onClick={onRemove}><X size={14} aria-hidden="true" /></button>
        )}
      </div>
      <div className="ln-inline-photo-requirement">
        <button type="button" className="ln-inline-photo-disclosure" aria-expanded={requirementOpen} aria-controls={requirementId} onClick={() => setRequirementOpen((open) => !open)}>
          需求<ChevronDown size={11} aria-hidden="true" />
        </button>
        <div id={requirementId} hidden={!requirementOpen}>
          {production ? <p className="ln-media-requirement-copy">{photo.requirement || "未填写"}</p>
            : <textarea className="ln-photo-requirement-input" rows={1} aria-label={`${label}图片需求`}
              value={photo.requirement} placeholder="请输入内容" onChange={(event) => onChange({ requirement: event.target.value })} />}
        </div>
      </div>
      {production && photo.source && <dialog ref={preview} className="ln-dialog ln-photo-preview" aria-labelledby={previewTitleId}
        onKeyDown={(event) => { if (event.key === "Escape") event.stopPropagation(); }} onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}>
        <div className="ln-dialog-header">
          <h2 id={previewTitleId}>图片预览</h2>
          <button type="button" className="ln-icon-button" aria-label="关闭图片预览" onClick={() => preview.current?.close()}><X size={19} aria-hidden="true" /></button>
        </div>
        <div className="ln-photo-preview-body"><NotePhoto photo={photo} /></div>
      </dialog>}
    </div>
  );
}
