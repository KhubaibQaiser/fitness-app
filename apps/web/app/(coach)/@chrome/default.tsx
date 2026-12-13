import { ShellPatternMark } from '@gymos/app/features/shell/shell-pattern-mark';

// Every coach URL has a slot page (`[...missing]` takes the rest), so this only stands in where Next has no
// match for the slot: it draws the 404's structure, as the page does there (ADR-0028 W4-shell).
const Default = () => <ShellPatternMark pattern="/[...missing]" />;

export default Default;
