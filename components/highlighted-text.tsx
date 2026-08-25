import { Fragment, CSSProperties } from "react";
import { topicHex } from "@/lib/topic-colors";

/**
 * I titoli (`header_title`) usano la sintassi `[[parola]]` per evidenziare.
 * Se viene specificato un topic, le keyword evidenziate assumono il colore della categoria.
 */
export function HighlightedText({
  text,
  topic,
}: {
  text: string;
  topic?: string;
}) {
  const parts = text.split(/(\[\[.+?\]\])/g);
  const color = topic ? topicHex(topic) : undefined;
  const style: CSSProperties = color ? { color } : {};

  return (
    <>
      {parts.map((part, i) => {
        const m = part.match(/^\[\[(.+?)\]\]$/);
        return m ? (
          <span
            key={i}
            className={color ? "font-bold" : "text-accent font-bold"}
            style={style}
          >
            {m[1]}
          </span>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        );
      })}
    </>
  );
}

/** Versione testuale pura (rimuove i markers), per attributi/SEO. */
export function stripHighlights(text: string): string {
  return text.replace(/\[\[(.+?)\]\]/g, "$1");
}
