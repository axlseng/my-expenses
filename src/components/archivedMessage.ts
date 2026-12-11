/** Toast after archiving a category or payment method. */
export function archivedMessage(name: string, affectedTemplates: number): string {
  return affectedTemplates === 0
    ? `“${name}” archived`
    : `“${name}” archived. ${affectedTemplates} recurring/favourite expense${affectedTemplates === 1 ? '' : 's'} now need${affectedTemplates === 1 ? 's' : ''} review.`;
}
