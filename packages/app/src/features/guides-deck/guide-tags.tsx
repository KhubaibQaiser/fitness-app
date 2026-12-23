export const GuideTags = ({ tags }: { tags: readonly string[] }) => (
  <ul className="tagc">
    {tags.map((tag) => (
      <li key={tag}>{tag}</li>
    ))}
  </ul>
);
