export const withoutLinks = (body: string): string => body.replace(/<\/?a(?:\s[^>]*)?>/gi, '');
