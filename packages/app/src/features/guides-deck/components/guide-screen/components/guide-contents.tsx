import type { GuideSection } from '../../../guide-types';

export const GuideContents = ({
  sections,
  current,
  figures,
  onGo,
}: {
  sections: readonly GuideSection[];
  current: string | undefined;
  figures?: Readonly<Record<string, string>> | undefined;
  onGo: (id: string) => void;
}) => (
  <ol className="toc">
    {sections.map(({ id, title, step }) => (
      <li key={id}>
        <button
          type="button"
          className="lr"
          aria-current={id === current ? 'true' : undefined}
          onClick={() => onGo(id)}
        >
          {figures === undefined ? null : (
            <i className="n" aria-hidden="true">
              {step}
            </i>
          )}
          <span>{title}</span>
          {figures?.[id] === undefined ? null : <em>{figures[id]}</em>}
        </button>
      </li>
    ))}
  </ol>
);
