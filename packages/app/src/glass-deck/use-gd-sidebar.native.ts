/**
 * Native keeps the floating dock at every width: its screens draw the phone layout on a tablet too (Today
 * 2.4), and shared 9.33 moves only the web's desktop to the sidebar.
 */
export const useGdSidebar = (): boolean => false;
