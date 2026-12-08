import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function NoteMediaName({ name, kind }: { name: string; kind: "图片" | "音频" }) {
  const [copyFeedback, setCopyFeedback] = useState<{ name: string; copied: boolean }>();
  const result = copyFeedback?.name === name ? copyFeedback.copied : undefined;
  const copyLabel = `复制${kind}命名`;

  async function copyName() {
    try {
      await navigator.clipboard.writeText(name);
      setCopyFeedback({ name, copied: true });
    } catch {
      setCopyFeedback({ name, copied: false });
    }
  }

  return <div className="ln-media-name">
    <span>命名：</span><span className="ln-media-name-value" title={name}>{name}</span>
    <button type="button" className="ln-icon-button" aria-label={copyLabel} title={copyLabel} onClick={copyName}>
      {result ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
    </button>
    <span className={result === false ? "ln-error" : "sr-only"} role="status">
      {result === true ? `已复制${kind}命名` : result === false ? "复制失败，请选中文件名手动复制" : ""}
    </span>
  </div>;
}
