import { splitHighlight } from '../lib/text';

/** Renders text with search matches wrapped in <mark>. */
export function Highlighted({ text, terms }: { text: string; terms: string[] }) {
  if (terms.length === 0) return <>{text}</>;
  const parts = splitHighlight(text, terms);
  return (
    <>
      {parts.map((part, index) =>
        part.match ? (
          <mark key={index} className="hl">
            {part.text}
          </mark>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </>
  );
}
