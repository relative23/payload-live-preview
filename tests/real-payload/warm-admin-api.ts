/**
 * Asks the admin's API once before the first test. The admin runs `next dev`, which compiles a route
 * on its first request, and Playwright waits for the admin page alone. The API was therefore still
 * cold when a test typed, and a preview that merges over REST shows nothing until it has answered:
 * on a loaded runner longer than an expectation waits (run 51245884942, findings).
 */
import { ADMIN_SERVER } from './origins';

export default async function warmAdminApi(): Promise<void> {
  const url = `${ADMIN_SERVER}/api/users/me`;
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`The admin's API answered ${String(answer.status)} to ${url}`);
}
