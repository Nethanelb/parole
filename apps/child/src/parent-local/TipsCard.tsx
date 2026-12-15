/** Calm and confidence tips, ported word for word from the prototype. */
import tips from '../i18n/tips.en.json';

interface Tip {
  lead?: string;
  text: string;
}
interface TipSection {
  summary: string;
  open?: boolean;
  items: Tip[];
}

const sections: TipSection[] = tips.sections;

export function TipsCard() {
  return (
    <section class="card tips" aria-labelledby="p-tips">
      <h2 id="p-tips">{tips.title}</h2>
      <p class="note">{tips.note}</p>
      {sections.map((s) => (
        <details key={s.summary} open={s.open}>
          <summary>{s.summary}</summary>
          <ul>
            {s.items.map((item) => (
              <li key={item.text}>
                {item.lead ? (
                  <>
                    <b>{item.lead}</b>{' '}
                  </>
                ) : null}
                {item.text}
              </li>
            ))}
          </ul>
        </details>
      ))}
    </section>
  );
}
