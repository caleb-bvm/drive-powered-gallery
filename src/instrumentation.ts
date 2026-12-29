/** Runs once when the server starts. Only the published site sends reminders and picks up albums cut off by a restart, never `next dev`. */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.NODE_ENV === 'production') {
    const { startReminders } = await import('./lib/reminders');
    startReminders();
    const { startResuming } = await import('./lib/albums');
    startResuming();
  }
}
