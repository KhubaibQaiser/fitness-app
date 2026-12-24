import type { MenuItem } from './client-page-view';

export const pressMenuItem = (
  item: MenuItem,
  acts: {
    handing: boolean;
    closeMenu: () => void;
    addNote: () => void;
    downloadPdf: (close: () => void) => void;
    openOutside: (href: string) => void;
    go: (href: string) => void;
  },
): void => {
  if (item.disabled === true || acts.handing) return;
  if (item.id === 'pdf') {
    acts.downloadPdf(acts.closeMenu);
    return;
  }
  acts.closeMenu();
  if (item.id === 'note') acts.addNote();
  else if (item.href !== undefined)
    (item.id === 'whatsapp' ? acts.openOutside : acts.go)(item.href);
};
