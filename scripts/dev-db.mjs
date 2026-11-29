import 'dotenv/config';
import { spawnSync } from 'node:child_process';
import net from 'node:net';

/**
 * Extracts target host and port from DATABASE_URL with localhost:5432 defaults.
 *
 * @returns {{ host: string; port: number }} Hostname and TCP port.
 */
function getTargetDbEndpoint() {
  const raw = process.env.DATABASE_URL;
  if (!raw) return { host: '127.0.0.1', port: 5432 };
  try {
    const url = new URL(raw);
    return {
      host: url.hostname || '127.0.0.1',
      port: url.port ? Number(url.port) : 5432,
    };
  } catch {
    return { host: '127.0.0.1', port: 5432 };
  }
}

/**
 * Checks whether PostgreSQL is already accepting TCP connections on the configured port.
 *
 * @param {string} host Target hostname to probe.
 * @param {number} port Target TCP port to probe.
 * @returns {Promise<boolean>} Promise resolving to true when a connection succeeds.
 */
function isPortOpen(host, port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    socket.setTimeout(1000);
    socket.on('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.on('error', () => resolve(false));
    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });
  });
}

async function ensureDatabaseRunning() {
  const candidates = [
    ['docker', ['compose', 'up', '-d', '--wait', 'db']],
    ['podman', ['compose', 'up', '-d', '--wait', 'db']],
  ];

  for (const [bin, args] of candidates) {
    const result = spawnSync(bin, args, { stdio: 'inherit', env: process.env });
    if (result.status === 0) {
      return;
    }
  }

  const endpoint = getTargetDbEndpoint();
  if (await isPortOpen(endpoint.host, endpoint.port)) {
    console.info(`PostgreSQL already reachable on ${endpoint.host}:${endpoint.port}; continuing.`);
    return;
  }

  console.error('Failed to start PostgreSQL via docker compose or podman compose.');
  process.exit(1);
}

void ensureDatabaseRunning();
