import type { ReactNode } from "react";
import { RichTextPreview } from "../animation-book/components/RequirementRichText";
import { EnglishCard } from "./EnglishCard";
import englishBanner from "./assets/english-banner-background.png";
import generalBanner from "./assets/general-banner-background.png";
import { isEnglishCard, layoutFields, photoUrl, sectionTitle, type BannerText, type NoteKind, type NoteBlock, type NoteEntry } from "./notes";
import { hasPinyin, vocabularyCharacters, vocabularyLabels } from "./vocabulary";

export function NoteBanner({ kind, banner, onChange }: {
  kind: NoteKind;
  banner: BannerText;
  onChange?: (field: keyof BannerText, value: string) => void;
}) {
  return (
    <header className="ln-banner" data-kind={kind}>
      <img src={kind === "english" ? englishBanner : generalBanner} alt="今日笔记" width={375} height={170} />
      {(["context", "lesson"] as const).map((field) => {
        const label = field === "context" ? "主题月名称  单元周名称" : "课时名称";
        return (
          <div className={`ln-banner-field ln-banner-${field}`} key={field}>
            <span aria-hidden={onChange ? true : undefined}>{banner[field] || (onChange ? label : "")}</span>
            {onChange && <input aria-label={label} placeholder={label} value={banner[field]}
              onChange={(event) => onChange(field, event.target.value)} />}
          </div>
        );
      })}
    </header>
  );
}

export function NoteHeading({ index, label }: { index: number; label: string }) {
  return <><span>{index + 1}</span><span>{label}</span></>;
}

export function NotePhoto({ photo }: Pick<NoteEntry, "photo">) {
  return photo?.source ? <img className="ln-note-photo" src={photoUrl(photo.source)} alt={photo.name || "配图"} /> : null;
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
  if (!wordSlot && !photoSlot && !entry.word?.trim()) return null;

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

export function NotePreview({ blocks, kind, banner }: { banner: BannerText; blocks: NoteBlock[]; kind: NoteKind }) {
  return (
    <article className="ln-note" data-kind={kind} aria-label="今日笔记">
      <NoteBanner kind={kind} banner={banner} />
      <div className="ln-note-body">
        {blocks.map((block, index) => (
          <section className="ln-note-section" key={block.id} data-section={block.id}>
            <h2 className="ln-note-title">{block.id === "words" ? sectionTitle(block.id) : <NoteHeading index={index} label={sectionTitle(block.id)} />}</h2>
            {isEnglishCard(block.id) ? (
              <div className="ln-card-list" data-type={block.id}>
                {block.entries.map((entry) => <EnglishCard key={entry.id} type={block.id === "word-card" ? "word-card" : "sentence-card"} entry={entry} label={sectionTitle(block.id)} />)}
              </div>
            ) : block.entries.map((entry) => {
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
