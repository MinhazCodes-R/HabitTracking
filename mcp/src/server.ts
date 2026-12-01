import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerHabitTools } from './habits.js';
import { registerGroupTools } from './groups.js';
import { registerJournalTools } from './journal.js';
import { registerWorkoutTools } from './workouts.js';

/** A fresh server with every tool registered; shared by the stdio and Worker entry points. */
export function createServer(): McpServer {
  const server = new McpServer({ name: 'habit-tracker', version: '0.2.0' });
  registerHabitTools(server);
  registerGroupTools(server);
  registerJournalTools(server);
  registerWorkoutTools(server);
  return server;
}
