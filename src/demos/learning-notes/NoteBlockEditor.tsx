import { useEffect, useId, useRef, useState } from "react";
import type { ChangeEvent, ComponentPropsWithRef, CSSProperties } from "react";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Check, ChevronDown, ChevronUp, Ellipsis, ImagePlus, Plus, Trash2, X } from "lucide-react";
import { RequirementRichText } from "../animation-book/components/RequirementRichText";
import { compressImage } from "../picture-book-editor/utils/imageCompress";
import dragIcon from "./assets/drag-handle.svg";
import photoPlaceholder from "./assets/photo-placeholder.svg";
import { NoteHeading, NotePhoto, Vocabulary, VocabularyLine, VocabularyWord } from "./NotePreview";
import { blockLabel, CONTENT_BLOCK_TYPES, createEntry, EMPTY_RICH_TEXT, layoutFields, LAYOUTS, openNoteEntry, type ContentBlockType, type LayoutId, type NoteBlock, type NoteEntry } from "./notes";
import { hasPinyin, updateVocabularySyllable, updateVocabularyText, vocabularyCharacters, vocabularyLabels } from "./vocabulary";

function useNoteSortSensors() {
  return useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates, scrollBehavior: "auto" }),
  );
}

function DragHandle({ label, className = "", ...props }: ComponentPropsWithRef<"button"> & { label: string }) {
  return (
    <button type="button" className={`ln-icon-button ln-drag-handle ${className}`.trim()} {...props} aria-label={label} title={label}>
      <img src={dragIcon} alt="" width={14} height={16} />
    </button>
  );
}

function LayoutPicture({ layout }: { layout: LayoutId }) {
  return <span className="ln-layout-picture" data-layout={layout} aria-hidden="true"><i /><b /></span>;
}

function EntryLayoutPicker({ value, label, onChange }: {
  value: LayoutId;
  label: string;
  onChange: (layout: LayoutId) => void;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const currentLabel = LAYOUTS.find(({ id }) => id === value)?.label;

  return (
    <>
      <button ref={trigger} type="button" className="ln-button ln-small ln-entry-layout-trigger" popoverTarget={id}
        aria-label={`${label}切换布局，当前为${currentLabel}`}>切换布局</button>
      <div id={id} className="ln-layout-popover" popover="auto" role="group" aria-label={`${label}图文布局`} onToggle={(event) => {
        if (event.newState === "open") event.currentTarget.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus({ preventScroll: true });
      }}>
        <div className="ln-layouts">
          {LAYOUTS.map(({ id: layout, label: layoutLabel }) => (
            <button type="button" className="ln-layout-tile" key={layout} aria-pressed={value === layout} onClick={(event) => {
              onChange(layout);
              event.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
              trigger.current?.focus({ preventScroll: true });
            }}><LayoutPicture layout={layout} />{layoutLabel}</button>
          ))}
        </div>
      </div>
    </>
  );
}

function PhotoField({ photo, label, inline, vocabulary, onChange, onRemove }: {
  photo: NonNullable<NoteEntry["photo"]>;
  label: string;
  inline: boolean;
  vocabulary?: boolean;
  onChange: (change: Partial<NonNullable<NoteEntry["photo"]>>) => void;
  onRemove?: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const uploadVersion = useRef(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [requirementOpen, setRequirementOpen] = useState(true);
  const requirementId = useId();

  useEffect(() => () => { uploadVersion.current += 1; }, []);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    uploadVersion.current += 1;
    const version = uploadVersion.current;
    setUploading(true);
    setError("");
    try {
      const source = await compressImage(file);
      if (uploadVersion.current === version) onChange({ source, name: file.name });
    } catch {
      if (uploadVersion.current === version) setError("图片读取失败，请重新选择。");
    } finally {
      if (uploadVersion.current === version) setUploading(false);
    }
  }

  function removePhoto() {
    uploadVersion.current += 1;
    setUploading(false);
    setError("");
    if (onRemove) onRemove();
    else onChange({ source: undefined, name: undefined });
  }

  const requirement = <input aria-label={`${label}图片需求`} value={photo.requirement} placeholder="请输入内容" onChange={(event) => onChange({ requirement: event.target.value })} />;
  const fileInput = <input ref={input} type="file" hidden aria-label={`${label}上传配图`} accept="image/png,image/jpeg,image/webp,image/gif" onChange={upload} />;
  const uploadLabel = photo.source ? "更换配图" : "上传配图";
  const openFilePicker = () => input.current?.click();

  if (vocabulary) return (
    <div className="ln-vocabulary-photo-field" role="group" aria-label={`${label}配图`}>
      <button type="button" className="ln-vocabulary-photo-trigger ln-photo-trigger" aria-label={uploadLabel} title={uploadLabel} disabled={uploading} onClick={openFilePicker}>
        {photo.source ? <NotePhoto photo={photo} /> : <><ImagePlus size={16} aria-hidden="true" />{uploading ? "读取中" : uploadLabel}</>}
      </button>
      <button type="button" className="ln-icon-button ln-vocabulary-remove" aria-label={`移除${label}配图`} title="移除配图" onClick={removePhoto}><X size={14} /></button>
      {fileInput}
      {error && <p role="alert" className="ln-error">{error}</p>}
    </div>
  );

  if (inline) return (
    <div className="ln-inline-photo-card" role="group" aria-label={`${label}配图`}>
      <div className="ln-inline-photo-stage">
        <span className="ln-inline-photo-tag">图片</span>
        {photo.source ? (
          <>
            <NotePhoto photo={photo} />
            <div className="ln-inline-photo-actions ln-hover-action">
              <button type="button" className="ln-button ln-small ln-photo-trigger" disabled={uploading} onClick={openFilePicker}>
                <ImagePlus size={13} />{uploading ? "读取中" : uploadLabel}
              </button>
              <button type="button" className="ln-icon-button ln-remove" aria-label={`移除${label}配图`} title="移除配图" onClick={removePhoto}><X size={15} /></button>
            </div>
          </>
        ) : (
          <button className="ln-inline-photo-placeholder ln-photo-trigger" type="button" aria-label={uploadLabel} title={uploadLabel} disabled={uploading} onClick={openFilePicker}>
            <img src={photoPlaceholder} alt="" />
            {uploading && <span role="status">读取中</span>}
          </button>
        )}
      </div>
      <div className="ln-inline-photo-requirement">
        <button type="button" className="ln-inline-photo-disclosure" aria-expanded={requirementOpen} aria-controls={requirementId} onClick={() => setRequirementOpen((open) => !open)}>
          需求<ChevronDown size={11} aria-hidden="true" />
        </button>
        <div id={requirementId} hidden={!requirementOpen}>{requirement}</div>
      </div>
      {fileInput}
      {error && <p role="alert" className="ln-error">{error}</p>}
    </div>
  );

  return (
    <div className="ln-field ln-photo-field">
      <span className="ln-field-label">图片</span>
      <div className="ln-photo-controls">
        <div className="ln-photo-row">
          {photo.source && <img src={photo.source} alt={photo.name || "配图"} />}
          <label className="ln-requirement">
            <span>需求</span>
            {requirement}
          </label>
          <button type="button" className="ln-button ln-small" disabled={uploading} onClick={openFilePicker}>
            <ImagePlus size={13} />{uploading ? "读取中" : uploadLabel}
          </button>
          {fileInput}
          {(onRemove || photo.source) && (
            <button type="button" className="ln-icon-button ln-remove" aria-label={`移除${label}配图`} title="移除配图" onClick={removePhoto}><X size={15} /></button>
          )}
        </div>
        {error && <p role="alert" className="ln-error">{error}</p>}
      </div>
    </div>
  );
}

const copyFields = ["meaning", "example"] as const;
const optionalFields = ["pinyin", ...copyFields, "photo"] as const;
type OptionalField = (typeof optionalFields)[number];

function InlineVocabulary({ entry, title, onChange }: {
  entry: NoteEntry;
  title: string;
  onChange: (update: (entry: NoteEntry) => NoteEntry) => void;
}) {
  const wordId = useId();
  const root = useRef<HTMLDivElement>(null);
  const [composingWord, setComposingWord] = useState<string>();
  const [editingPinyin, setEditingPinyin] = useState<{ index: number; draft: string }>();
  const enabled = {
    pinyin: hasPinyin(entry),
    meaning: entry.meaning !== undefined,
    example: entry.example !== undefined,
    photo: Boolean(entry.photo),
  };
  const word = composingWord ?? entry.word ?? "";
  const empty = !word.trim();
  const tiled = composingWord === undefined && /^[\p{Unified_Ideograph}〇]{1,5}$/u.test(word);
  const units = vocabularyCharacters(entry);
  const syllables = enabled.pinyin ? units.map(({ syllable }) => syllable) : [];
  const wordStyle = tiled ? { "--ln-tile-count": Array.from(word).length } as CSSProperties : undefined;
  const activeReading = editingPinyin && units[editingPinyin.index]?.syllable;
  const automaticReading = editingPinyin && vocabularyCharacters({ ...entry, autoPinyin: true, pinyinOverrides: undefined })[editingPinyin.index]?.syllable;

  function focusControl(selector: string) {
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(selector)?.focus());
  }

  function addField(field: OptionalField) {
    onChange((current) => {
      if (field === "pinyin") return { ...current, autoPinyin: true };
      if (field === "photo") return { ...current, photo: { requirement: "" } };
      return { ...current, [field]: "" };
    });
    focusControl(field === "pinyin"
      ? units.some(({ isHan }) => isHan) ? "[data-pinyin-index]" : "[data-note-entry-focus]"
      : `[data-vocabulary-field="${field}"] :is(textarea, .ln-photo-trigger)`);
  }

  function removeField(field: OptionalField) {
    if (field === "pinyin") setEditingPinyin(undefined);
    onChange((current) => field === "pinyin"
      ? { ...current, autoPinyin: undefined, pinyin: undefined, pinyinOverrides: undefined }
      : { ...current, [field]: undefined });
    focusControl(`[data-add-vocabulary-field="${field}"]`);
  }

  function removeButton(field: OptionalField) {
    const label = field === "pinyin" ? "整行拼音" : vocabularyLabels[field];
    return <button type="button" className="ln-icon-button ln-vocabulary-remove" aria-label={`移除${title}${label}`} title={`移除${label}`} onClick={() => removeField(field)}><X size={14} /></button>;
  }

  function changeWord(value: string) {
    onChange((current) => updateVocabularyText(current, value, hasPinyin(current)));
  }

  function closePinyin(returnFocus = false) {
    if (!editingPinyin) return;
    setEditingPinyin(undefined);
    if (returnFocus) focusControl(`[data-pinyin-index="${editingPinyin.index}"]`);
  }

  function commitPinyin(returnFocus = false) {
    if (!editingPinyin) return;
    const value = editingPinyin.draft.trim().normalize("NFC");
    if (value !== activeReading) {
      onChange((current) => updateVocabularySyllable(current, editingPinyin.index, value));
    }
    closePinyin(returnFocus);
  }

  function setPinyinOverride(value: string | undefined) {
    if (!editingPinyin) return;
    onChange((current) => updateVocabularySyllable(current, editingPinyin.index, value));
    closePinyin(true);
  }

  function renderSyllable({ character, syllable }: (typeof units)[number], index: number) {
    const label = `第 ${index + 1} 字「${character}」的拼音`;
    const active = editingPinyin?.index === index;
    return (
      <span className="ln-pinyin-slot" data-pinyin-control data-active={active}>
        <button type="button" className="ln-pinyin-trigger" data-empty={!syllable} data-pinyin-index={index} aria-hidden={active || undefined}
          aria-label={`${title} ${syllable ? "编辑" : "添加"}${label}${syllable ? `，当前为 ${syllable}` : ""}`}
          onPointerDown={(event) => { if (editingPinyin) event.preventDefault(); }} onClick={() => {
            commitPinyin();
            setEditingPinyin({ index, draft: syllable });
            requestAnimationFrame(() => {
              const input = root.current?.querySelector<HTMLInputElement>(".ln-pinyin-input");
              input?.focus();
              input?.select();
            });
          }}>{syllable || "+"}</button>
        {active && <input type="text" className="ln-pinyin-input" aria-label={`${title} 编辑${label}`} value={editingPinyin.draft} maxLength={16}
          autoComplete="off" spellCheck={false} onChange={(event) => setEditingPinyin({ index, draft: event.target.value })} onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Enter") {
              event.preventDefault();
              commitPinyin(true);
            } else if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              closePinyin(true);
            }
          }} />}
      </span>
    );
  }

  return (
    <div className="ln-inline-vocabulary" ref={root} onBlur={(event) => {
      const nextFocus = event.relatedTarget;
      if (!(nextFocus instanceof Element && root.current?.contains(nextFocus) && nextFocus.closest("[data-pinyin-control]"))) commitPinyin();
    }}>
      <Vocabulary entry={entry} wordSlot={(
        <div className="ln-vocabulary-word-row">
          <div className="ln-vocabulary-word-editor" data-empty={empty} data-tiled={tiled} style={wordStyle}>
            {!empty && <span className="ln-vocabulary-word-display"><VocabularyWord entry={entry} units={units} wordInputId={wordId} renderSyllable={enabled.pinyin ? renderSyllable : undefined} /></span>}
            {enabled.pinyin && (tiled ? (
              <output className="ln-vocabulary-edit-pinyin" aria-label="拼音">
                {syllables.map((syllable, index) => <span key={index}>{syllable}</span>)}
              </output>
            ) : (
              <output className="ln-vocabulary-edit-pinyin" aria-label="拼音">{syllables.filter(Boolean).join(" ") || (empty && "输入文本后自动生成拼音")}</output>
            ))}
            <textarea id={wordId} data-note-entry-focus required rows={1} wrap={tiled ? "off" : "soft"} aria-label={`${title} 文本`} placeholder="输入好词好句（必填）" value={word}
              onCompositionStart={(event) => setComposingWord(event.currentTarget.value)} onCompositionEnd={(event) => {
                setComposingWord(undefined);
                changeWord(event.currentTarget.value);
              }}
              onChange={(event) => {
                if (composingWord === undefined) changeWord(event.target.value);
                else setComposingWord(event.target.value);
              }} />
          </div>
          {enabled.pinyin && removeButton("pinyin")}
        </div>
      )} copySlot={copyFields.some((field) => enabled[field]) ? copyFields.map((field) => enabled[field] && (
        <VocabularyLine key={field} field={field} action={removeButton(field)}>
          <div data-vocabulary-field={field}>
            <textarea rows={1} aria-label={`${title} ${vocabularyLabels[field]}`} placeholder={field === "meaning" ? "输入释义" : "输入例句"} value={entry[field] ?? ""} onChange={(event) => {
              const value = event.target.value;
              onChange((current) => ({ ...current, [field]: value }));
            }} />
          </div>
        </VocabularyLine>
      )) : undefined} photoSlot={entry.photo && (
        <div data-vocabulary-field="photo">
          <PhotoField photo={entry.photo} label={title} inline vocabulary
            onChange={(change) => onChange((current) => current.photo ? { ...current, photo: { ...current.photo, ...change } } : current)}
            onRemove={() => removeField("photo")} />
        </div>
      )} />
      {editingPinyin ? (
        <div className="ln-vocabulary-add-fields ln-pinyin-actions" data-pinyin-control role="group" aria-label={`${title} 单字拼音操作`} onPointerDown={(event) => event.preventDefault()}>
          {(activeReading || editingPinyin.draft.trim()) && (
            <button type="button" className="ln-button ln-small" onClick={() => setPinyinOverride("")}>清除此字拼音</button>
          )}
          {(activeReading !== automaticReading || entry.pinyinOverrides?.[editingPinyin.index] === "") && (
            <button type="button" className="ln-button ln-small" onClick={() => setPinyinOverride(undefined)}>恢复自动</button>
          )}
          <button type="button" className="ln-button ln-small ln-pinyin-done" onClick={() => commitPinyin(true)}>完成</button>
        </div>
      ) : optionalFields.some((field) => !enabled[field]) && (
        <div className="ln-vocabulary-add-fields" role="group" aria-label={`添加${title}的可选字段`}>
          {optionalFields.filter((field) => !enabled[field]).map((field) => (
            <button key={field} type="button" className="ln-button ln-small" data-add-vocabulary-field={field} aria-label={`添加${vocabularyLabels[field]}`} onClick={() => addField(field)}>
              <Plus size={12} aria-hidden="true" />{vocabularyLabels[field]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ContentTypePicker({ value, label, onChange }: {
  value: ContentBlockType;
  label: string;
  onChange: (value: ContentBlockType) => void;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const currentLabel = CONTENT_BLOCK_TYPES.find((type) => type.id === value)?.label;

  return (
    <>
      <button ref={trigger} type="button" className="ln-button ln-small ln-content-type-trigger" popoverTarget={id}
        aria-label={`${label}类型，当前为${currentLabel}`}>
        <span className="ln-content-type-swatch" data-content-type={value} aria-hidden="true" />
        类型<ChevronDown size={12} aria-hidden="true" />
      </button>
      <div id={id} className="ln-floating-panel ln-content-type-panel" popover="auto" role="group" aria-label={`${label}类型`} onToggle={(event) => {
        if (event.newState === "open") event.currentTarget.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus({ preventScroll: true });
      }}>
        {CONTENT_BLOCK_TYPES.map(({ id: type, label: typeLabel }) => (
          <button key={type} type="button" className="ln-content-type-option" aria-pressed={type === value} onClick={(event) => {
            onChange(type);
            event.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
            trigger.current?.focus({ preventScroll: true });
          }}>
            <span className="ln-content-type-swatch" data-content-type={type} aria-hidden="true" />
            {typeLabel}
            {type === value && <Check size={14} aria-hidden="true" />}
          </button>
        ))}
      </div>
    </>
  );
}

function EntryEditor({ entry, index, block, inline, onChange, onRemove, onInsertAfter }: {
  entry: NoteEntry;
  index: number;
  block: NoteBlock;
  inline: boolean;
  onChange: (update: (entry: NoteEntry) => NoteEntry) => void;
  onRemove: () => void;
  onInsertAfter: () => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: entry.id });
  const isWord = block.id === "words";
  const isInlineContentBlock = inline && !isWord;
  const title = `${isWord ? "好词好句" : "内容块"} ${index + 1}`;
  const entryLabel = `${blockLabel(block.id)} ${title}`;
  const dragHandle = block.entries.length > 1 && (
    <DragHandle ref={setActivatorNodeRef} label={`排序${title}`} {...attributes} {...listeners} className={inline ? "ln-hover-action" : undefined} />
  );
  const layout = entry.layout ?? block.layout;
  const fields = layoutFields(layout);
  const photoField = (
    <PhotoField key="photo" photo={entry.photo ?? { requirement: "" }} label={title} inline={inline} onChange={(change) => onChange((current) => ({
      ...current, photo: { requirement: "", ...current.photo, ...change },
    }))} onRemove={isWord ? () => onChange((current) => ({ ...current, photo: undefined })) : undefined} />
  );
  const contentType = entry.contentType ?? "default";

  function vocabularyField(key: Exclude<keyof typeof vocabularyLabels, "photo">) {
    const label = vocabularyLabels[key];
    const isWordField = key === "word";
    const value = key === "pinyin" && entry.autoPinyin
      ? vocabularyCharacters(entry).map(({ syllable }) => syllable).filter(Boolean).join(" ")
      : entry[key] ?? "";
    return (
      <label className="ln-field" data-field={key} key={key}>
        <span className="ln-field-label">{label}</span>
        <input aria-label={`${title} ${label}`} data-note-entry-focus={isWordField || undefined} required={isWordField} value={value} placeholder="请输入内容" onChange={(event) => {
          const nextValue = event.target.value;
          onChange((current) => {
            if (key === "pinyin") return { ...current, pinyin: nextValue, autoPinyin: undefined, pinyinOverrides: undefined };
            if (key === "word") return updateVocabularyText(current, nextValue);
            return { ...current, [key]: nextValue };
          });
        }} />
      </label>
    );
  }

  return (
    <div className="ln-entry" id={`ln-entry-${entry.id}`} ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} data-dragging={isDragging} data-vocabulary={isWord || undefined} tabIndex={inline ? -1 : undefined} onPointerDown={inline ? (event) => {
      if (event.pointerType === "touch" && event.target instanceof Element && !event.target.closest("button, input, textarea, label, [contenteditable], [popover]")) {
        event.currentTarget.focus({ preventScroll: true });
      }
    } : undefined}>
      {inline && dragHandle}
      <div className={inline ? "ln-entry-header ln-hover-action" : "ln-entry-header"}>
        <span>{title}</span>
        <div className="ln-entry-actions">
          {!inline && dragHandle}
          {isInlineContentBlock && <EntryLayoutPicker value={layout} label={entryLabel} onChange={(value) => {
            if (value !== layout) onChange((current) => ({ ...current, layout: value }));
          }} />}
          {isInlineContentBlock && <ContentTypePicker value={contentType} label={entryLabel} onChange={(value) => {
            if (value !== contentType) onChange((current) => ({ ...current, contentType: value === "default" ? undefined : value }));
          }} />}
          <button type="button" className="ln-icon-button ln-remove" aria-label={`删除${title}`} title={inline && isWord ? "删除词条" : `删除${title}`} onClick={onRemove}><X size={16} /></button>
        </div>
      </div>
      {isWord ? (
        inline ? (
          <InlineVocabulary entry={entry} title={title} onChange={onChange} />
        ) : (
          <>
            {vocabularyField("word")}
            {vocabularyField("pinyin")}
            {copyFields.map(vocabularyField)}
            {entry.photo ? photoField : (
              <button type="button" className="ln-button ln-small" onClick={() => onChange((current) => ({ ...current, photo: { requirement: "" } }))}>
                <Plus size={13} />添加配图
              </button>
            )}
          </>
        )
      ) : (
        <div className="ln-entry-layout ln-content-layout" data-layout={layout} data-paired={fields.length === 2} data-content-type={inline ? contentType : undefined}>
          {fields.map((field) => field === "photo" ? photoField : (
            <div className="ln-field ln-entry-text" key={field}>
              <span className="ln-field-label">富文本</span>
              <RequirementRichText basicToolbar value={entry.richText ?? EMPTY_RICH_TEXT} placeholder="请输入内容" fieldLabel={`${entryLabel} 富文本`} onChange={(richText) => onChange((current) => ({ ...current, richText }))} />
            </div>
          ))}
        </div>
      )}
      {inline && (
        <button type="button" className="ln-button ln-small ln-inline-entry-add ln-hover-action" aria-label={`在${title}后${isWord ? "新增好词好句" : "添加内容块"}`} onClick={onInsertAfter}>
          <Plus size={13} />{isWord ? "好词好句" : "添加内容块"}
        </button>
      )}
    </div>
  );
}

function getSharedLayout(block: NoteBlock) {
  const firstLayout = block.entries[0]?.layout ?? block.layout;
  return block.entries.every((entry) => (entry.layout ?? block.layout) === firstLayout) ? firstLayout : undefined;
}

export function NoteBlockEditor({ block, index, collapsed, inline, onChange, onToggle, onRemove }: {
  block: NoteBlock;
  index: number;
  collapsed: boolean;
  inline: boolean;
  onChange: (update: (block: NoteBlock) => NoteBlock) => void;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: block.id });
  const sensors = useNoteSortSensors();
  const label = blockLabel(block.id);
  const isWord = block.id === "words";
  const sharedLayout = getSharedLayout(block);
  const destinations = (
    <div className="ln-destinations">
      <label><input type="checkbox" checked={block.weekly} onChange={(event) => {
        const weekly = event.target.checked;
        onChange((current) => ({ ...current, weekly }));
      }} />进入周笔记</label>
      <label><input type="checkbox" checked={block.report} onChange={(event) => {
        const report = event.target.checked;
        onChange((current) => ({ ...current, report }));
      }} />进入报告</label>
    </div>
  );

  function reorderEntries({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    onChange((current) => {
      const from = current.entries.findIndex(({ id }) => id === active.id);
      const to = current.entries.findIndex(({ id }) => id === over.id);
      return from < 0 || to < 0 ? current : { ...current, entries: arrayMove(current.entries, from, to) };
    });
  }

  function chooseLayout(layout: LayoutId) {
    onChange((current) => ({
      ...current,
      layout,
      entries: current.entries.map((entry) => entry.layout === undefined ? entry : { ...entry, layout: undefined }),
    }));
  }

  function insertEntry(afterId?: string) {
    const entry = createEntry();
    onChange((current) => {
      const index = current.entries.findIndex(({ id }) => id === afterId);
      const position = index < 0 ? current.entries.length : index + 1;
      const inheritedLayout = inline ? current.entries[position - 1]?.layout : getSharedLayout(current);
      const inserted = !isWord && inheritedLayout !== undefined ? { ...entry, layout: inheritedLayout } : entry;
      return { ...current, entries: [...current.entries.slice(0, position), inserted, ...current.entries.slice(position)] };
    });
    if (inline) openNoteEntry(entry.id);
  }

  return (
    <section className="ln-block" ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} data-dragging={isDragging} data-section={block.id} aria-label={label}>
      <div className="ln-block-header">
        <DragHandle ref={setActivatorNodeRef} label={`排序${label}`} {...attributes} {...listeners} />
        <h2>{inline ? (
          <span className="ln-note-title" id={`ln-section-${block.id}`} tabIndex={0} onPointerDown={(event) => {
            if (event.pointerType === "touch") event.currentTarget.focus({ preventScroll: true });
          }}><NoteHeading index={index} label={label} /></span>
        ) : (
          <button type="button" id={`ln-block-toggle-${block.id}`} aria-expanded={!collapsed} aria-controls={`ln-block-${block.id}`} onClick={onToggle}>
            <span className="ln-block-number">{String(index + 1).padStart(2, "0")}</span>{label}
          </button>
        )}</h2>
        {inline ? (
          <div className="ln-inline-header-actions ln-hover-action">
            <button type="button" className="ln-icon-button" aria-label={`${label}更多操作`} title="更多操作" popoverTarget={`ln-options-${block.id}`}><Ellipsis size={16} /></button>
            <div className="ln-floating-panel ln-inline-options-panel" id={`ln-options-${block.id}`} popover="auto">
              {destinations}
            </div>
            <button type="button" className="ln-icon-button ln-remove" aria-label={`删除${label}板块`} title={`删除${label}板块`} onClick={onRemove}><Trash2 size={16} aria-hidden="true" /></button>
          </div>
        ) : (
          <>
            {!isWord && (
              <fieldset className="ln-header-layouts" aria-label={`${label}图文布局`}>
                {LAYOUTS.map((layout) => (
                  <label className="ln-header-layout" key={layout.id}>
                    <input type="radio" name={`ln-layout-${block.id}`} aria-label={layout.label}
                      checked={sharedLayout === layout.id} onChange={() => chooseLayout(layout.id)} />
                    <LayoutPicture layout={layout.id} />
                    <span className="ln-layout-tip" aria-hidden="true">{layout.label}</span>
                  </label>
                ))}
              </fieldset>
            )}
            {destinations}
            <div className="ln-block-actions">
              <button type="button" className="ln-icon-button" aria-label={`${collapsed ? "展开" : "收起"}${label}`} aria-controls={`ln-block-${block.id}`} aria-expanded={!collapsed} onClick={onToggle}>
                {collapsed ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
              </button>
              <button type="button" className="ln-icon-button ln-remove" aria-label={`删除${label}板块`} title={`删除${label}板块`} onClick={onRemove}><Trash2 size={16} aria-hidden="true" /></button>
            </div>
          </>
        )}
      </div>
      {(inline || !collapsed) && (
        <div className="ln-block-body" id={`ln-block-${block.id}`}>
          <DndContext id={`ln-entries-${block.id}`} sensors={sensors} collisionDetection={closestCenter} onDragEnd={reorderEntries}>
            <SortableContext items={block.entries.map((entry) => entry.id)} strategy={verticalListSortingStrategy}>
              {block.entries.map((entry, entryIndex) => (
                <EntryEditor key={entry.id} entry={entry} index={entryIndex} block={block} inline={inline} onInsertAfter={() => insertEntry(entry.id)}
                  onChange={(update) => onChange((current) => ({
                    ...current,
                    entries: current.entries.map((item) => item.id === entry.id ? update(item) : item),
                  }))}
                  onRemove={() => onChange((current) => ({
                    ...current,
                    entries: current.entries.filter(({ id }) => id !== entry.id),
                  }))}
                />
              ))}
            </SortableContext>
          </DndContext>
          {(!inline || block.entries.length === 0) && (
            <button type="button" className={inline && isWord ? "ln-button ln-plain ln-add-vocabulary" : "ln-button ln-add-entry"} onClick={() => insertEntry()}>
              <Plus size={14} />{isWord ? "新增好词好句" : "新增内容块"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
