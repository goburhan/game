export interface Sock { send(text: string): void; close(): void }
export interface Conn { sock: Sock }
export const MAX_PLAYERS: number;
export function cleanName(s: unknown): string;
export class Hub {
  constructor(o?: { now?: () => number; url?: (origin: string) => string; log?: (s: string) => void });
  rooms: Map<string, unknown>;
  connect(sock: Sock, origin?: string): Conn;
  close(c: Conn): void;
  message(c: Conn, text: string): void;
  tick(): void;
}
