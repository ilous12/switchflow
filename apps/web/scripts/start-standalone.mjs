// Runs the standalone build locally the way the Docker image does:
// static assets must sit next to the standalone server.
import { cpSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const webRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const target = join(webRoot, '.next/standalone/apps/web/.next/static');
rmSync(target, { recursive: true, force: true });
cpSync(join(webRoot, '.next/static'), target, { recursive: true });
await import(join(webRoot, '.next/standalone/apps/web/server.js'));
