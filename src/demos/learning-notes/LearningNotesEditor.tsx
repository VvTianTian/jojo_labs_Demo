import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { ArrowLeft, Check, ListTree, Maximize, Minimize, Play, Plus, X } from "lucide-react";
import { Link } from "react-router-dom";
import { NoteBlockEditor } from "./NoteBlockEditor";
import { NOTE_OUTLINE_ID, NoteOutline } from "./NoteOutline";
import { NoteBanner, NotePreview } from "./NotePreview";
import { readNoteDraft, saveNoteDraft } from "./noteStorage";
import { availableBlocks, englishExample, isEnglishCard, NOTE_LESSON_ID, type NoteDraft, type NoteKind, STORAGE_KEY, blockLabel, createBlock, loadNotes, openNoteEntry, type BlockId, type NoteBlock } from "./notes";
import "./learning-notes.css";

function AddBlock({ blocks, position, open, placement, kind, onOpen, onClose, onAdd }: {
  blocks: NoteBlock[];
  position: number;
  open: boolean;
  placement: "empty" | "between" | "end";
  kind: NoteKind;
  onOpen: (position: number) => void;
  onClose: () => void;
  onAdd: (position: number, ids: BlockId[]) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<BlockId[]>([]);
  const [opensUp, setOpensUp] = useState(false);
  const used = new Set(blocks.map(({ id }) => id));
  const menuId = `ln-add-options-${position}`;
  const inlineSeam = placement === "between";
  const buttonLabel = inlineSeam || placement === "empty" ? "新增板块" : "添加板块";

  useEffect(() => {
    if (!open) return;
    menu.current?.showPopover({ source: trigger.current ?? undefined });
    const firstOption = menu.current?.querySelector<HTMLElement>("input:not(:disabled)");
    (firstOption ?? menu.current)?.focus({ preventScroll: true });
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) onClose();
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open, onClose]);

  function closeAndRestoreFocus() {
    onClose();
    trigger.current?.focus({ preventScroll: true });
  }

  return (
    <div className={`ln-add ln-add--${placement}`} ref={root} data-open={open} data-opens-up={opensUp} data-inline-seam={inlineSeam} onPointerDown={inlineSeam ? (event) => {
      if (event.pointerType === "touch" && event.target === event.currentTarget) trigger.current?.focus({ preventScroll: true });
    } : undefined}>
      <button ref={trigger} type="button"
        className={inlineSeam ? "ln-button ln-inline-block-add" : "ln-button ln-add-button"}
        aria-label={placement === "between" ? `在第${position}个板块后新增板块` : buttonLabel}
        title={placement === "between" ? "在此处插入板块" : undefined}
        aria-expanded={open} aria-controls={open ? menuId : undefined}
        onClick={() => {
          if (open) closeAndRestoreFocus();
          else {
            const anchor = trigger.current?.getBoundingClientRect();
            const pane = root.current?.closest(".ln-editor-pane")?.getBoundingClientRect();
            setOpensUp(Boolean(anchor && pane && pane.bottom - anchor.bottom < 242 && anchor.top - pane.top > 242));
            setSelected([]);
            onOpen(position);
          }
        }}>
        <Plus size={placement === "end" ? 16 : 14} aria-hidden="true" />
        {buttonLabel}
      </button>
      {open && (
        <div className="ln-floating-panel ln-inline-add-menu" popover="manual" ref={menu} id={menuId} role="group" aria-label="选择学习笔记板块" tabIndex={-1} onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.stopPropagation();
          closeAndRestoreFocus();
        }}>
          {availableBlocks(kind).map(({ id, label }) => {
            const added = used.has(id);
            return (
              <label key={id} className="ln-add-option" data-added={added}>
                <input type="checkbox" disabled={added} checked={selected.includes(id)} onChange={(event) => {
                  const checked = event.target.checked;
                  setSelected((current) => checked ? [...current, id] : current.filter((value) => value !== id));
                }} />
                <span>{label}</span>
                {added && <small>已添加</small>}
              </label>
            );
          })}
          <div className="ln-menu-footer">
            <button type="button" className="ln-button ln-primary ln-small" disabled={!selected.length} onClick={() => {
              onAdd(position, selected);
            }}>添加{selected.length > 0 ? `（${selected.length}）` : ""}</button>
          </div>
        </div>
      )}
    </div>
  );
}

type Confirmation = { kind: "reset" } | { kind: "delete"; id: BlockId };
const NOTE_TABS = [
  { value: "general", label: "通用笔记" },
  { value: "english", label: "英语笔记" },
] as const;
const NOTE_ROLES = [
  { value: "research", label: "教研" },
  { value: "production", label: "制作" },
] as const;
type NoteRole = (typeof NOTE_ROLES)[number]["value"];
type NoteDrafts = Record<NoteKind, NoteDraft>;

export function LearningNotesEditor({ standalone = false, initialNotes, audioDemo = false }: { standalone?: boolean; audioDemo?: boolean; initialNotes?: NoteBlock[] }) {
  const baseKey = audioDemo ? `${STORAGE_KEY}:audio-demo` : standalone ? `${STORAGE_KEY}:standalone` : STORAGE_KEY;
  const [loaded, setLoaded] = useState<NoteDrafts>();
  useEffect(() => {
    let active = true;
    const englishKey = `${baseKey}:english`;
    Promise.all([readNoteDraft(baseKey).catch(() => undefined), readNoteDraft(englishKey).catch(() => undefined)])
      .then(([general, english]) => {
        if (active) setLoaded({
          general: loadNotes(baseKey, initialNotes, "general", general),
          english: loadNotes(englishKey, audioDemo ? englishExample() : [], "english", english),
        });
      });
    return () => { active = false; };
  }, [baseKey, initialNotes, audioDemo]);

  return loaded ? <LearningNotesWorkbench standalone={standalone} audioDemo={audioDemo} baseKey={baseKey} initialDrafts={loaded} />
    : <p role="status">正在加载学习笔记…</p>;
}

function LearningNotesWorkbench({ standalone, audioDemo, baseKey, initialDrafts }: {
  standalone: boolean;
  audioDemo: boolean;
  baseKey: string;
  initialDrafts: NoteDrafts;
}) {
  const [kind, setKind] = useState<NoteKind>(audioDemo ? "english" : "general");
  const [role, setRole] = useState<NoteRole>("research");
  const research = role === "research";
  const storageKey = kind === "general" ? baseKey : `${baseKey}:english`;
  const [savedNotes, setSavedNotes] = useState(initialDrafts);
  const [drafts, setDrafts] = useState(savedNotes);
  const saved = savedNotes[kind];
  const draft = drafts[kind];
  const { blocks, banner } = draft;
  function setBlocks(update: (current: NoteBlock[]) => NoteBlock[]) {
    setDrafts((current) => ({ ...current, [kind]: { ...current[kind], blocks: update(current[kind].blocks) } }));
  }
  const [menu, setMenu] = useState<number | null>(null);
  const [full, setFull] = useState(false);
  const [notice, setNotice] = useState("");
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [revision, setRevision] = useState(0);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [outlineTarget, setOutlineTarget] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const outlineToggle = useRef<HTMLButtonElement>(null);
  const previewDialog = useRef<HTMLDialogElement>(null);
  const confirmDialog = useRef<HTMLDialogElement>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates, scrollBehavior: "auto" }),
  );
  const dirty = draft !== saved && (JSON.stringify(draft) !== JSON.stringify(saved)
    || blocks.some((block, index) => block.entries.some((entry, entryIndex) => (
      entry.audio?.file !== saved.blocks[index]?.entries[entryIndex]?.audio?.file
    ))));
  function selectTab(value: NoteKind) {
    if (value === kind) return;
    closeMenu();
    setOutlineOpen(false);
    setOutlineTarget(null);
    setNotice("");
    setKind(value);
  }

  useEffect(() => {
    if (confirmation) confirmDialog.current?.showModal();
  }, [confirmation]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 3500);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  function addBlocks(position: number, ids: BlockId[]) {
    const candidates = ids.map(createBlock);
    setBlocks((current) => {
      const newBlocks = candidates.filter(({ id }) => !current.some((block) => block.id === id));
      return [...current.slice(0, position), ...newBlocks, ...current.slice(position)];
    });
    setMenu(null);
    if (candidates[0]?.entries[0]) openNoteEntry(candidates[0].entries[0].id);
  }

  function updateBlock(id: BlockId, update: (block: NoteBlock) => NoteBlock) {
    setBlocks((current) => current.map((block) => block.id === id ? update(block) : block));
  }

  function reorderBlocks({ active, over }: DragEndEvent) {
    if (!research || !over || active.id === over.id) return;
    setBlocks((current) => {
      const from = current.findIndex(({ id }) => id === active.id);
      const to = current.findIndex(({ id }) => id === over.id);
      return from < 0 || to < 0 ? current : arrayMove(current, from, to);
    });
    setMenu(null);
  }

  async function save() {
    if (research) {
      for (const block of blocks) {
        if (block.id !== "words" && !isEnglishCard(block.id)) continue;
        const empty = block.entries.find((entry) => !entry.word?.trim());
        if (empty) {
          setNotice(`请填写${blockLabel(block.id)}的${isEnglishCard(block.id) ? "英文" : "文本"}`);
          openNoteEntry(empty.id);
          return;
        }
      }
    }
    setSaving(true);
    try {
      await saveNoteDraft(storageKey, draft);
      setSavedNotes((current) => ({ ...current, [kind]: draft }));
      setNotice("已保存到当前浏览器");
    } catch {
      setNotice("保存失败，浏览器无法写入草稿。");
    } finally {
      setSaving(false);
    }
  }

  function confirm() {
    if (confirmation?.kind === "delete") {
      setBlocks((current) => current.filter(({ id }) => id !== confirmation.id));
    } else {
      setDrafts((current) => ({ ...current, [kind]: saved }));
      setOutlineTarget(null);
      setRevision((current) => current + 1);
      setNotice("已恢复到上次保存的内容");
    }
    setMenu(null);
    confirmDialog.current?.close();
  }

  function navigateToNote(targetId: string) {
    const target = document.getElementById(targetId);
    if (!target) return;
    setOutlineTarget(targetId);
    setOutlineOpen(false);
    closeMenu();
    target.focus({ preventScroll: true });
    target.scrollIntoView({
      block: "start",
      inline: "nearest",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }

  function renderAdd(position: number, placement: "empty" | "between" | "end") {
    return <AddBlock blocks={blocks} position={position} placement={placement} kind={kind} open={menu === position} onOpen={setMenu} onClose={closeMenu} onAdd={addBlocks} />;
  }

  return (
    <main className="ln-workbench" data-full={full} data-role={role} onKeyDown={(event) => {
      if (event.key !== "Escape" || previewDialog.current?.open || confirmDialog.current?.open
        || event.currentTarget.querySelector("[popover]:popover-open")) return;
      if (outlineOpen && outlineToggle.current?.getClientRects().length) {
        setOutlineOpen(false);
        outlineToggle.current.focus();
      } else if (full) setFull(false);
    }}>
      <header className="ln-window-bar">
        <span className="ln-window-dots" aria-hidden="true"><i /><i /><i /></span>
        {standalone ? <span className="ln-back">工作台</span> : (
          <Link to="/" className="ln-back" title="返回 Demo 首页"><ArrowLeft size={16} />工作台</Link>
        )}
        <div className="ln-mode-switch ln-role-switch" role="group" aria-label="工作角色">
          {NOTE_ROLES.map(({ value, label }) => (
            <button key={value} type="button" aria-pressed={role === value} onClick={() => {
              closeMenu();
              setRole(value);
            }}>{label}</button>
          ))}
        </div>
      </header>

      <div className="ln-workbench-main">
        <section className="ln-task" aria-label="课程信息">
          <div className="ln-task-heading">
            <span className="ln-task-tag ln-task-tag--type">产</span>
            <span className="ln-task-tag ln-task-tag--status">进行中</span>
            <span className="ln-task-tag ln-task-tag--number">{NOTE_LESSON_ID}</span>
            <h2>庄子成语：庖丁解牛</h2>
            <span className="ln-task-description">读一读 · 学习笔记需求</span>
          </div>
          <div className="ln-task-details">
            <span className="ln-task-tag"><span>课程</span>二十四单元 · 第二周</span>
            <span className="ln-task-tag"><span>主题</span>精读《成语里的科学》</span>
          </div>
        </section>

        <section className="ln-tool" aria-labelledby="ln-tool-title">
          <header className="ln-tool-bar">
            <div className="ln-tool-heading">
              <h1 id="ln-tool-title">学习笔记工具</h1>
              <div className="ln-mode-switch" role="tablist" aria-label="笔记类型">
                {NOTE_TABS.map(({ value, label }) => (
                  <button type="button" key={value} role="tab" id={`ln-tab-${value}`} aria-controls="ln-note-panel"
                    aria-selected={kind === value} tabIndex={kind === value ? 0 : -1} onClick={() => selectTab(value)}
                    onKeyDown={(event) => {
                      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
                      event.preventDefault();
                      const next = event.key === "Home" ? "general" : event.key === "End" ? "english" : kind === "general" ? "english" : "general";
                      selectTab(next);
                      document.getElementById(`ln-tab-${next}`)?.focus();
                    }}>{label}</button>
                ))}
              </div>
            </div>
            <div className="ln-tool-actions">
                <button ref={outlineToggle} type="button" className="ln-button ln-plain ln-outline-trigger" aria-expanded={outlineOpen}
                  aria-controls={NOTE_OUTLINE_ID} onClick={() => {
                    closeMenu();
                    setOutlineOpen(!outlineOpen);
                    if (!outlineOpen) requestAnimationFrame(() => document.getElementById(NOTE_OUTLINE_ID)?.focus({ preventScroll: true }));
                  }}><ListTree size={16} aria-hidden="true" />目录</button>
              <button type="button" className="ln-button ln-plain" onClick={() => {
                setMenu(null);
                previewDialog.current?.showModal();
              }}><Play size={14} />预览</button>
              <span className="ln-tool-separator" />
              <button type="button" className="ln-button ln-plain" onClick={() => {
                setMenu(null);
                setFull((current) => !current);
              }}>{full ? <Minimize size={16} /> : <Maximize size={16} />}{full ? "退出全屏" : "全屏"}</button>
              <div className="ln-save-actions">
                <button type="button" className="ln-button" disabled={!dirty || saving} onClick={() => setConfirmation({ kind: "reset" })}>取消</button>
                <button type="button" className="ln-button ln-primary" disabled={saving} onClick={save}>{saving ? "保存中…" : "保存"}</button>
              </div>
            </div>
          </header>

          <div className="ln-workspace" data-mode="inline" id="ln-note-panel" role="tabpanel" aria-labelledby={`ln-tab-${kind}`}>
            {outlineOpen && <div className="ln-outline-scrim" aria-hidden="true" onPointerDown={() => setOutlineOpen(false)} />}
            <NoteOutline key={kind} blocks={blocks} open={outlineOpen} activeTarget={outlineTarget} onNavigate={navigateToNote} />
            <div className="ln-editor-pane" aria-label="笔记编辑区" key={`${kind}-${revision}`}>
              <article className="ln-note-canvas ln-note" data-kind={kind} aria-label="今日笔记编辑区">
                <NoteBanner kind={kind} banner={banner} onChange={research ? (field, value) => {
                  setDrafts((current) => ({
                    ...current,
                    [kind]: { ...current[kind], banner: { ...current[kind].banner, [field]: value } },
                  }));
                } : undefined} />
                <div className="ln-note-editor-body">
                  {blocks.length === 0 ? (
                    <div className="ln-empty">
                      {research ? renderAdd(0, "empty") : <p className="ln-production-empty">当前笔记暂无板块</p>}
                    </div>
                  ) : (
                    <DndContext id="ln-block-order" sensors={sensors} collisionDetection={closestCenter} onDragEnd={reorderBlocks}>
                      <SortableContext items={blocks.map(({ id }) => id)} strategy={verticalListSortingStrategy}>
                        {blocks.map((block, index) => (
                          <Fragment key={`${role}-${block.id}`}>
                            <NoteBlockEditor block={block} index={index} kind={kind} research={research}
                              onChange={(update) => updateBlock(block.id, update)}
                              onRemove={() => setConfirmation({ kind: "delete", id: block.id })}
                            />
                            {research && index < blocks.length - 1 && renderAdd(index + 1, "between")}
                          </Fragment>
                        ))}
                      </SortableContext>
                      {research && renderAdd(blocks.length, "end")}
                    </DndContext>
                  )}
                </div>
              </article>
            </div>
          </div>
        </section>
      </div>

      <dialog ref={previewDialog} className="ln-dialog ln-preview-dialog" data-kind={kind} aria-labelledby="ln-preview-title"
        onClose={(event) => event.currentTarget.querySelectorAll("audio").forEach((audio) => audio.pause())} onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}>
        <div className="ln-dialog-header">
          <h2 id="ln-preview-title">今日笔记预览</h2>
          <button type="button" className="ln-icon-button" aria-label="关闭预览" onClick={() => previewDialog.current?.close()}><X size={19} /></button>
        </div>
        <div className="ln-dialog-preview"><div className="ln-phone" tabIndex={0}><NotePreview blocks={blocks} banner={banner} kind={kind} /></div></div>
      </dialog>

      <dialog ref={confirmDialog} className="ln-dialog ln-confirm-dialog" aria-labelledby="ln-confirm-title" onClose={() => setConfirmation(null)}>
        <h2 id="ln-confirm-title">{confirmation?.kind === "delete" ? `删除「${blockLabel(confirmation.id)}」？` : "放弃未保存的修改？"}</h2>
        <p>{confirmation?.kind === "delete" ? "该板块及其内容会从当前笔记中移除。" : "编辑器将恢复到上次保存的内容。"}</p>
        <div className="ln-confirm-actions">
          <button type="button" className="ln-button" autoFocus onClick={() => confirmDialog.current?.close()}>返回</button>
          <button type="button" className="ln-button ln-primary" onClick={confirm}>{confirmation?.kind === "delete" ? "删除板块" : "放弃修改"}</button>
        </div>
      </dialog>
      <div className="ln-notice-region" role="status">{notice && <span>{notice.startsWith("已") && <Check size={15} />}{notice}</span>}</div>
    </main>
  );
}
