import { pageText, paragraphs } from '../../../shared/content';
import { useData } from '../DataContext';

/** A page's introduction (editable in Admin → about; defaults in shared/content.ts), in the "Who we are" card style. */
export function PageIntro({ id, eyebrow }: { id: string; eyebrow: string }) {
  const t = pageText(id, useData().data!.content);
  if (!t) return null;
  const [lead, ...rest] = paragraphs(t.body);
  return (
    <section className="who-we-are page-intro">
      <p className="eyebrow">{eyebrow}</p>
      {t.title && <h2>{t.title}</h2>}
      {lead && <p className="lead">{lead}</p>}
      {rest.map((p, i) => <p key={i}>{p}</p>)}
    </section>
  );
}
