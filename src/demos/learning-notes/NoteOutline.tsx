import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { blockLabel, isEnglishCard, layoutFields, sectionTitle, type BlockId, type NoteBlock, type NoteEntry } from "./notes";

export const NOTE_OUTLINE_ID = "ln-note-outline";

function entrySummary(block: NoteBlock, entry: NoteEntry) {
  if (isEnglishCard(block.id)) return entry.word?.trim() || `空${blockLabel(block.id)}`;
  if (block.id === "words") return entry.word?.replace(/\s+/g, " ").trim() || "空词条";

  const text = entry.richText?.text.replace(/\s+/g, " ").trim();
  const photo = entry.photo?.source ? "「图片」" : entry.photo?.requirement.replace(/\s+/g, " ").trim();
  return layoutFields(entry.layout ?? block.layout)
    .map((field) => field === "text" ? text : photo)
    .filter(Boolean)
    .join(" ") || "空内容块";
}

export function NoteOutline({ blocks, open, activeTarget, onNavigate }: {
  blocks: NoteBlock[];
  open: boolean;
  activeTarget: string | null;
  onNavigate: (targetId: string) => void;
}) {
  const [collapsed, setCollapsed] = useState<BlockId[]>([]);

  return (
    <nav id={NOTE_OUTLINE_ID} className="ln-outline" aria-label="笔记目录" data-open={open} tabIndex={-1}>
      <h2 className="ln-outline-title">目录</h2>
      {blocks.length === 0 ? <p className="ln-outline-empty">添加板块后显示目录</p> : (
        <ol className="ln-outline-sections" role="list">
          {blocks.map((block, index) => {
            const number = index + 1;
            const label = sectionTitle(block.id);
            const target = `ln-section-${block.id}`;
            const childrenId = `ln-outline-entries-${block.id}`;
            const expanded = !collapsed.includes(block.id);
            return (
              <li key={block.id}>
                <div className="ln-outline-section" data-active={activeTarget === target}>
                  <span className="ln-outline-number" aria-hidden="true">{number}</span>
                  {block.entries.length > 0 ? (
                    <button type="button" className="ln-outline-toggle" aria-expanded={expanded} aria-controls={childrenId}
                      aria-label={`${expanded ? "收起" : "展开"}${label}目录`} onClick={() => {
                        setCollapsed((current) => expanded ? [...current, block.id] : current.filter((id) => id !== block.id));
                      }}><ChevronDown size={14} aria-hidden="true" /></button>
                  ) : <span className="ln-outline-toggle-slot" />}
                  <button type="button" className="ln-outline-link ln-outline-section-link" aria-current={activeTarget === target ? "location" : undefined}
                    onClick={() => onNavigate(target)}>{label}</button>
                </div>
                {block.entries.length > 0 && (
                  <ol className="ln-outline-entries" id={childrenId} role="list" hidden={!expanded}>
                    {block.entries.map((entry, entryIndex) => {
                      const summary = entrySummary(block, entry);
                      const entryTarget = `ln-entry-${entry.id}`;
                      return (
                        <li key={entry.id}>
                          <button type="button" className="ln-outline-link ln-outline-entry" title={summary}
                            aria-current={activeTarget === entryTarget ? "location" : undefined} onClick={() => onNavigate(entryTarget)}>
                            <span>{number}.{entryIndex + 1}</span>
                            <span className="ln-outline-summary">{summary}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </nav>
  );
}
