import { Text } from '@gymos/ui';

const HIDDEN = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  opacity: 0,
} as const;

export const PlanHiddenHeading = ({ children }: { children: string }) => (
  <Text role="heading" aria-level={1} style={HIDDEN}>
    {children}
  </Text>
);
