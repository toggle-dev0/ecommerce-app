import { spawn } from 'node:child_process';

const rawArgs = process.argv.slice(2);
let port = process.env.PORT || '3000';
let hostname = '0.0.0.0';

for (let i = 0; i < rawArgs.length; i++) {
  const arg = rawArgs[i];
  if (arg.startsWith('--port=')) {
    port = arg.split('=')[1] || port;
  } else if (arg === '--port' || arg === '-p') {
    port = rawArgs[i + 1] || port;
    i++;
  } else if (arg.startsWith('--host=')) {
    hostname = arg.split('=')[1] || hostname;
  } else if (arg === '--host' || arg === '-H' || arg === '--hostname') {
    hostname = rawArgs[i + 1] || hostname;
    i++;
  }
}

const child = spawn(
  'npx',
  ['next', 'dev', '-p', port, '-H', hostname],
  { stdio: 'inherit', env: process.env }
);

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
