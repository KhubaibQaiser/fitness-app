export const GuideFormula = ({ lines }: { lines: readonly string[] }) => (
  <p className="fm">
    {lines.map((line) => (
      <span key={line}>{line}</span>
    ))}
  </p>
);
