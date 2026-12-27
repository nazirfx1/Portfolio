const net = require('net');
const path = require('path');
const { spawn } = require('child_process');

const root = path.join(__dirname, '..');

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

async function startServer(preferredPort) {
  const port = preferredPort || await getFreePort();
  const servePath = path.join(root, 'node_modules', 'serve', 'build', 'main.js');
  const child = spawn(process.execPath, [
    servePath,
    '.',
    '-l',
    `tcp://127.0.0.1:${port}`,
    '-n',
    '-L',
  ], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let output = '';
  let exitCode = null;
  child.stdout.on('data', (chunk) => { output += chunk.toString(); });
  child.stderr.on('data', (chunk) => { output += chunk.toString(); });
  child.once('exit', (code) => { exitCode = code; });

  const url = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 20000;

  while (Date.now() < deadline) {
    if (exitCode !== null) {
      throw new Error(`Local server exited before it was ready on ${url} (code ${exitCode})\n${output}`);
    }

    try {
      const response = await fetch(url);
      const html = await response.text();
      if (response.ok && html.includes('Abdinasir Ismail')) {
        return { url, child, output };
      }
    } catch {
      // Server is not ready yet.
    }
    await delay(200);
  }

  child.kill();
  throw new Error(`Local server did not start on ${url}\n${output}`);
}

async function stopServer(child) {
  if (!child || child.exitCode !== null) {
    return;
  }

  child.kill();
  await Promise.race([
    new Promise((resolve) => child.once('exit', resolve)),
    delay(2500),
  ]);

  if (child.exitCode === null) {
    child.kill('SIGKILL');
  }
}

async function withServer(task, port) {
  const server = await startServer(port);
  try {
    return await task(server.url);
  } finally {
    await stopServer(server.child);
  }
}

module.exports = { withServer };
