import type { Hub } from './rooms.mjs';
export function lanAddresses(): string[];
export function attachRooms(server: unknown, log?: (s: string) => void, only?: boolean): Hub;
export function serve(port: number, root: string): Promise<import('node:http').Server>;
