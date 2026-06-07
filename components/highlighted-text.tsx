import { Fragment } from "react";

/**
 * I titoli (`header_title`) usano la sintassi `[[parola]]` per evidenziare.
 * Qui la rendiamo come testo accentato. Senza markers, e' testo normale.
 */
export function HighlightedText({ text }: { text: string }) {
  const parts = text.split(/(\[\[.+?\]\])/g);
  return (
    <>
      {parts.map((part, i) => {
        const m = part.match(/^\[\[(.+?)\]\]$/);
        return m ? (
          <span key={i} className="text-accent">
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
