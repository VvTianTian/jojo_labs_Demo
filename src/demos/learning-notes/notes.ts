import type { RichTextDocument } from "../animation-book/types";

import familyImage from "./assets/english-family.png";
import whoImage from "./assets/english-who.png";
import youImage from "./assets/english-you.png";

const GENERAL_BLOCK_TYPES = [
  { id: "method", label: "写作方法" },
  { id: "story", label: "故事回顾" },
  { id: "knowledge", label: "文常积累" },
  { id: "words", label: "好词好句" },
  { id: "reflection", label: "课后输出" },
  { id: "school", label: "校内对标" },
] as const;

const ENGLISH_BLOCK_TYPES = [
  { id: "word-card", label: "核心词汇" },
  { id: "sentence-card", label: "核心句型" },
  { id: "activity", label: "互动小任务" },
] as const;

const BLOCK_TYPES = [...GENERAL_BLOCK_TYPES, ...ENGLISH_BLOCK_TYPES];
export type NoteKind = "general" | "english";

export function availableBlocks(kind: NoteKind) {
  return kind === "general" ? GENERAL_BLOCK_TYPES : [
    ...ENGLISH_BLOCK_TYPES,
    ...GENERAL_BLOCK_TYPES.filter(({ id }) => id !== "words"),
  ];
}

export function isEnglishCard(id: BlockId): id is "word-card" | "sentence-card" {
  return id === "word-card" || id === "sentence-card";
}

const sampleImages: Record<string, string> = {
  "sample:family": familyImage,
  "sample:who": whoImage,
  "sample:you": youImage,
};

export function photoUrl(source: string) {
  return Object.hasOwn(sampleImages, source) ? sampleImages[source] : source;
}

export const CONTENT_BLOCK_TYPES = [
  { id: "default", label: "默认" },
  { id: "emphasis", label: "强调块" },
  { id: "tip", label: "提示块" },
] as const;

export const LAYOUTS = [
  { id: "image-top", label: "上图下文", fields: ["photo", "text"] },
  { id: "text-top", label: "上文下图", fields: ["text", "photo"] },
  { id: "image-left", label: "左图右文", fields: ["photo", "text"] },
  { id: "text-left", label: "右图左文", fields: ["text", "photo"] },
  { id: "text", label: "只有文", fields: ["text"] },
  { id: "image", label: "只有图", fields: ["photo"] },
] as const;

export type BlockId = (typeof BLOCK_TYPES)[number]["id"];
export type LayoutId = (typeof LAYOUTS)[number]["id"];
export type ContentBlockType = (typeof CONTENT_BLOCK_TYPES)[number]["id"];

export interface AudioRequirement {
  script: string;
  scriptEdited?: boolean;
  supplement?: RichTextDocument;
  file?: File;
}

export interface NoteEntry {
  audio?: AudioRequirement;
  id: string;
  layout?: LayoutId;
  contentType?: ContentBlockType;
  richText?: RichTextDocument;
  word?: string;
  pinyin?: string;
  autoPinyin?: boolean;
  pinyinOverrides?: Record<number, string>;
  meaning?: string;
  example?: string;
  photo?: { requirement: string; source?: string; name?: string };
}

export interface NoteBlock {
  id: BlockId;
  layout: LayoutId;
  wordLayout?: LayoutId;
  weekly: boolean;
  report: boolean;
  entries: NoteEntry[];
}

export const EMPTY_RICH_TEXT: RichTextDocument = { html: "", text: "" };
export const NOTE_LESSON_ID = "LS_105189";
export const STORAGE_KEY = "web-test:learning-notes:1";

export const blockLabel = (id: BlockId) => BLOCK_TYPES.find((block) => block.id === id)!.label;

export const sectionTitle = blockLabel;

export const layoutFields = (id: LayoutId) => LAYOUTS.find((layout) => layout.id === id)!.fields;

export const createEntry = (): NoteEntry => ({ id: crypto.randomUUID() });

export function openNoteEntry(id: string) {
  requestAnimationFrame(() => {
    const entry = document.getElementById(`ln-entry-${id}`);
    const field = entry?.querySelector<HTMLElement>("[data-note-entry-focus]")
      ?? entry?.querySelector<HTMLElement>("[contenteditable], .ln-photo-requirement-input");
    field?.focus();
  });
}

export const createBlock = (id: BlockId): NoteBlock => ({
  id,
  layout: "text",
  weekly: true,
  report: false,
  entries: [createEntry()],
});

export function englishExample(): NoteBlock[] {
  const words = createBlock("word-card");
  words.entries = [
    ["family", "家庭", "family"],
    ["happy", "开心的", "family"],
    ["who", "谁", "who"],
    ["you", "你", "you"],
  ].map(([word, meaning, picture]) => ({
    ...createEntry(), word, meaning, photo: { source: `sample:${picture}`, requirement: "", name: word },
  }));
  words.entries[0].photo = { requirement: "画一家人，爸爸妈妈抱着两个娃娃" };
  words.entries[0].audio = {
    script: "Family",
    scriptEdited: true,
    supplement: { html: "<p>叫叫音色，读慢一点</p>", text: "叫叫音色，读慢一点" },
  };
  const sentence = createBlock("sentence-card");
  sentence.entries = [{ ...createEntry(), word: "I am happy.", meaning: "我很开心。", audio: { script: "I am happy." } }];
  const activity = createBlock("activity");
  const lines = [
    "小朋友，今天掌握了心情词语 happy（开心的），快给爸爸妈妈大声表达开心的心情吧。",
    "我很开心！I am happy！",
  ];
  activity.entries = [{ ...createEntry(), richText: {
    text: lines.join("\n"),
    html: lines.map((line) => `<p>${line.replace(/I am happy！|happy/g, '<span style="color:#ff6400">$&</span>')}</p>`).join(""),
  } }];
  return [words, sentence, activity];
}

const textTags = new Set(["b", "strong", "i", "em", "u", "br", "div", "p", "span", "font"]);
const colorPattern = /^(#[\da-f]{3,8}|rgba?\([\d., %]+\))$/i;

function restoreRichText(value: RichTextDocument): RichTextDocument {
  const parsed = new DOMParser().parseFromString(value.html, "text/html");
  parsed.body.querySelectorAll("*").forEach((node) => {
    if (!textTags.has(node.localName)) {
      node.replaceWith(document.createTextNode(node.textContent ?? ""));
      return;
    }
    const color = (node as HTMLElement).style.color || node.getAttribute("color") || "";
    for (const { name } of Array.from(node.attributes)) node.removeAttribute(name);
    if (colorPattern.test(color)) (node as HTMLElement).style.color = color;
  });
  return { html: parsed.body.innerHTML, text: parsed.body.textContent?.trim() ?? "" };
}

export type BannerText = { context: string; lesson: string };
export type NoteDraft = { banner: BannerText; blocks: NoteBlock[] };

export function loadNotes(storageKey: string, initialNotes: NoteBlock[] = [], kind: NoteKind = "general", persisted?: unknown): NoteDraft {
  const defaults: NoteDraft = {
    banner: {
      context: "二十四单元  第二周 精读：《成语里的科学》",
      lesson: kind === "english" ? "WEEK3  DAY 1" : "《庄子成语：庖丁解牛》",
    },
    blocks: initialNotes,
  };
  try {
    const stored: unknown = persisted ?? JSON.parse(localStorage.getItem(storageKey) ?? "null");
    const document = stored && typeof stored === "object" && "blocks" in stored ? stored : null;
    const blocks = document ? document.blocks : stored;
    if (!Array.isArray(blocks)) return defaults;
    const fields = document && "banner" in document ? document.banner : null;
    const banner = { ...defaults.banner };
    if (fields && typeof fields === "object") {
      if ("context" in fields && typeof fields.context === "string") banner.context = fields.context;
      if ("lesson" in fields && typeof fields.lesson === "string") banner.lesson = fields.lesson;
    }
    const knownIds = new Set<BlockId>(availableBlocks(kind).map(({ id }) => id));
    const restored = blocks.filter((block: NoteBlock) => {
      if (!block || !knownIds.delete(block.id) || !Array.isArray(block.entries)) return false;
      return LAYOUTS.some(({ id }) => id === block.layout);
    }).map((block: NoteBlock) => ({
      ...block,
      wordLayout: LAYOUTS.find(({ id }) => id === block.wordLayout)?.id,
      entries: block.entries.map((entry) => ({
        ...entry,
        layout: LAYOUTS.find(({ id }) => id === entry.layout)?.id,
        contentType: CONTENT_BLOCK_TYPES.find(({ id }) => id === entry.contentType)?.id,
        richText: entry.richText && restoreRichText(entry.richText),
        audio: typeof entry.audio?.script === "string" ? {
          script: block.id === "word-card" && !entry.audio.scriptEdited && !entry.audio.script
            ? entry.word?.trim() ?? ""
            : entry.audio.script,
          scriptEdited: entry.audio.scriptEdited === true || undefined,
          supplement: typeof entry.audio.supplement?.html === "string" ? restoreRichText(entry.audio.supplement) : undefined,
          file: entry.audio.file instanceof File ? entry.audio.file : undefined,
        } : undefined,
        photo: entry.photo && {
          ...entry.photo,
          source: Object.hasOwn(sampleImages, entry.photo.source ?? "") || /^data:image\/jpeg;base64,[\da-z+/=]+$/i.test(entry.photo.source ?? "")
            ? entry.photo.source
            : undefined,
        },
      })),
    }));
    return { banner, blocks: restored };
  } catch {
    return defaults;
  }
}
