import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { setClock } from '../../src/lib/date';
import { configureClient, type ClientConfig } from './client.js';
import { createServer } from './server.js';

interface Env extends ClientConfig {
  /** Shared secret; requests must send it as a Bearer token or as the last path segment. */
  MCP_AUTH_TOKEN: string;
  /** IANA zone that decides what "today" is (Workers run in UTC). */
  HABIT_TZ?: string;
}

/**
 * Workers run in UTC, but every date in this app is a local calendar day. Make the shared
 * clock return a Date whose (UTC = Worker-local) fields read as wall-clock time in `tz`, so
 * toLocalDateStr / getDate arithmetic behave exactly as they do in the user's browser.
 */
function wallClockIn(tz: string): () => Date {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23',
    year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  });
  return () => {
    const p = Object.fromEntries(fmt.formatToParts(new Date()).map(x => [x.type, x.value]));
    return new Date(Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second));
  };
}

function authorized(request: Request, url: URL, token: string | undefined): boolean {
  if (!token) return false;
  const header = request.headers.get('authorization');
  const supplied = header?.startsWith('Bearer ') ? header.slice(7) : url.pathname.split('/').pop() ?? '';
  // Constant-time compare so the token can't be recovered byte by byte from response timing.
  const a = new TextEncoder().encode(supplied);
  const b = new TextEncoder().encode(token);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/' || url.pathname === '/health') return new Response('ok');
    if (!url.pathname.startsWith('/mcp')) return new Response('Not found', { status: 404 });
    if (!authorized(request, url, env.MCP_AUTH_TOKEN)) return new Response('Unauthorized', { status: 401 });

    configureClient(env);
    setClock(wallClockIn(env.HABIT_TZ ?? 'America/Toronto'));

    // Stateless: a fresh server + transport per request, JSON responses instead of SSE.
    const server = createServer();
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    await server.connect(transport);
    return transport.handleRequest(request);
  },
};
