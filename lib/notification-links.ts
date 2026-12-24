/** The page a notification opens, or null when its entity has none. */
export function getNotificationLink(entityType: string, entityId: string): string | null {
  switch (entityType) {
    case 'ArticleRevision':
      return `/revisions/${entityId}`;
    case 'VerificationRequest':
      return `/verification-requests/${entityId}`;
    case 'User':
      return `/users/${entityId}`;
    default:
      return null;
  }
}
