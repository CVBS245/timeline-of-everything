// The GitHub repository that hosts this site. Used for "Report an inaccuracy" links.
export const GITHUB_REPO = 'CVBS245/timeline-of-everything';

export function reportIssueUrl(itemTitle?: string, itemId?: string): string {
  const params = new URLSearchParams({ template: 'inaccuracy.yml' });
  if (itemTitle) params.set('title', `Inaccuracy: ${itemTitle}`);
  if (itemId) params.set('item', itemId);
  return `https://github.com/${GITHUB_REPO}/issues/new?${params.toString()}`;
}
