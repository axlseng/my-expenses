/** Error with a message that is safe and meaningful to show to the user. */
export class UserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UserError';
  }
}

/** Turns any failure into a short message for the user. */
export function describeError(err: unknown): string {
  if (err instanceof UserError) return err.message;
  const name = (err as { name?: string })?.name ?? '';
  const inner = (err as { inner?: { name?: string } })?.inner?.name ?? '';
  if (name === 'QuotaExceededError' || inner === 'QuotaExceededError') {
    return 'Your phone is out of storage for this app. Free up space and try again.';
  }
  if (name === 'DatabaseClosedError') return 'The app’s data connection was closed. Reload the app and try again.';
  return 'Could not save. Nothing was changed. Please try again.';
}
