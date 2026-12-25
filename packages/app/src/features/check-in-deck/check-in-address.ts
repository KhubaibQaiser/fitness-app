export const checkInAddressed = (pathname: string, clientId: string): string | null | undefined => {
  const client = `/clients/${clientId}`;
  if (pathname === `${client}/check-in`) return null;
  const saved = `${client}/check-ins/`;
  return pathname.startsWith(saved) ? pathname.slice(saved.length) : undefined;
};
