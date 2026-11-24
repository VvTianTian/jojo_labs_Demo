import type { ReactNode } from "react";
import { RichTextPreview } from "../animation-book/components/RequirementRichText";
import banner from "./assets/note-banner.png";
import { blockLabel, layoutFields, type NoteBlock, type NoteEntry } from "./notes";
import { hasPinyin, vocabularyCharacters, vocabularyLabels } from "./vocabulary";

export function NoteBanner() {
  return <img className="ln-banner" src={banner} alt="今日笔记 · 庄子成语：庖丁解牛" width={300} height={136} />;
}

export function NoteHeading({ index, label }: { index: number; label: string }) {
  return <><span>{index + 1}</span><span>{label}</span></>;
}

export function NotePhoto({ photo }: Pick<NoteEntry, "photo">) {
  return photo?.source ? <img className="ln-note-photo" src={photo.source} alt={photo.name || "配图"} /> : null;
}

type VocabularyCharacter = ReturnType<typeof vocabularyCharacters>[number];

export function VocabularyWord({ entry, units = vocabularyCharacters(entry), wordInputId, renderSyllable }: {
  entry: NoteEntry;
  units?: VocabularyCharacter[];
  wordInputId?: string;
  renderSyllable?: (unit: VocabularyCharacter, index: number) => ReactNode;
}) {
  return (
    <span className="ln-word" data-pinyin={hasPinyin(entry)}>
      {units.map((unit, index) => {
        const { character, syllable, isHan } = unit;
        const glyph = wordInputId ? (
          <label htmlFor={wordInputId} className="ln-word-character" data-han={isHan} aria-hidden="true">{character}</label>
        ) : (
          <span className="ln-word-character" data-han={isHan}>{character}</span>
        );
        return (
          <span className="ln-word-unit" key={index}>
            {renderSyllable && isHan ? (
              <span className="ln-word-syllable-editor">{renderSyllable(unit, index)}{glyph}</span>
            ) : syllable ? <ruby>{glyph}<rt>{syllable}</rt></ruby> : glyph}
          </span>
        );
      })}
    </span>
  );
}

export function VocabularyLine({ field, children, action }: { field: "meaning" | "example"; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="ln-vocabulary-line">
      <span className="ln-vocabulary-badge">{vocabularyLabels[field]}</span>
      <div className="ln-vocabulary-value">{children}</div>
      {action}
    </div>
  );
}

export function Vocabulary({ entry, wordSlot, copySlot, photoSlot }: {
  entry: NoteEntry;
  wordSlot?: ReactNode;
  copySlot?: ReactNode;
  photoSlot?: ReactNode;
}) {
  if (!wordSlot && !entry.word?.trim()) return null;

  const photo = photoSlot ?? (entry.photo?.source ? <NotePhoto photo={entry.photo} /> : null);
  const copy = copySlot ?? (entry.meaning?.trim() || entry.example?.trim() ? (
    <>
      {entry.meaning?.trim() && <VocabularyLine field="meaning">{entry.meaning}</VocabularyLine>}
      {entry.example?.trim() && <VocabularyLine field="example">{entry.example}</VocabularyLine>}
    </>
  ) : null);

  return (
    <div className="ln-vocabulary">
      {wordSlot ?? <VocabularyWord entry={entry} />}
      {(photo || copy) && (
        <div className="ln-vocabulary-details" data-paired={Boolean(photo && copy)}>
          {photo && <div className="ln-vocabulary-photo">{photo}</div>}
          {copy && <div className="ln-vocabulary-copy">{copy}</div>}
        </div>
      )}
    </div>
  );
}

export function NotePreview({ blocks }: { blocks: NoteBlock[] }) {
  return (
    <article className="ln-note" aria-label="今日笔记">
      <NoteBanner />
      <div className="ln-note-body">
        {blocks.map((block, index) => (
          <section className="ln-note-section" key={block.id} data-section={block.id}>
            <h2 className="ln-note-title">{block.id === "words" ? blockLabel(block.id) : <NoteHeading index={index} label={blockLabel(block.id)} />}</h2>
            {block.entries.map((entry) => {
              if (block.id === "words") return <Vocabulary key={entry.id} entry={entry} />;
              const layout = entry.layout ?? block.layout;
              const fields = layoutFields(layout).filter((field) => (
                field === "photo" ? Boolean(entry.photo?.source) : Boolean(entry.richText?.text)
              ));
              if (fields.length === 0) return null;

              return (
                <div key={entry.id} className="ln-note-entry ln-content-layout" data-layout={layout} data-paired={fields.length === 2} data-content-type={entry.contentType}>
                  {fields.map((field) => field === "photo" ? <NotePhoto key={field} photo={entry.photo} /> : (
                    entry.richText && <RichTextPreview key={field} value={entry.richText} />
                  ))}
                </div>
              );
            })}
          </section>
        ))}
      </div>
    </article>
  );
}
