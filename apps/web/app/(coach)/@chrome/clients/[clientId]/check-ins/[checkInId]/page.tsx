import { ShellPatternMark } from '@gymos/app/features/shell/shell-pattern-mark';

// The shell's structure for this route comes from its pattern, known at build (ADR-0028 W4-shell).
const Page = () => <ShellPatternMark pattern="/clients/[clientId]/check-ins/[checkInId]" />;

export default Page;
