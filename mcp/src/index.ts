#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { config as loadEnv } from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { configureClient } from './client.js';
import { createServer } from './server.js';

const here = dirname(fileURLToPath(import.meta.url));

// mcp/.env wins; the repo-root .env supplies the URL + anon key the web app already uses.
loadEnv({ path: resolve(here, '../.env') });
loadEnv({ path: resolve(here, '../../.env') });
configureClient(process.env as Record<string, string | undefined>);

// stdio is the transport: the MCP client spawns this process and talks over stdin/stdout,
// so nothing may be written to stdout except protocol frames.
await createServer().connect(new StdioServerTransport());
console.error('habit-tracker MCP server ready');
