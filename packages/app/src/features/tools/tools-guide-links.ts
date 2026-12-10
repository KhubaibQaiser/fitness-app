/** The two guide screens Tools leads to, with their shipped words (the Tools guides panel reads them too). */
export const TOOLS_GUIDE_LINKS = [
  {
    href: '/tools/targets' as const,
    title: 'How targets are calculated',
    subtitle: 'BMR, TDEE, goals, macros, fiber, and safety floors, live from the engine.',
  },
  {
    href: '/tools/meals' as const,
    title: 'How meals are planned',
    subtitle: 'Breakfast allowlist, lunch/dinner patterns, snacks, and prep defaults.',
  },
] as const;
