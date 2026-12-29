export function projectPath(slug: string, subPath: string): string {
  const clean = subPath.replace(/^\/+/, '').replace(/^communications\/calling\//, '');
  const sep = clean.includes('?') ? '&' : '?';
  return '/' + clean + (slug ? sep + 'slug=' + encodeURIComponent(slug) : '');
}
