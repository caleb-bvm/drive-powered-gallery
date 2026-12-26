/** Runs once when the server starts. Only the published site sends reminders, never `next dev`. */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.NODE_ENV === 'production') {
    const { startReminders } = await import('./lib/reminders');
    startReminders();
  }
}
