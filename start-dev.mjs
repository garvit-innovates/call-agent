import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

function launch(name, cwd) {
  const child = spawn(npmCmd, ['run', 'dev'], {
    cwd: path.join(__dirname, cwd),
    stdio: 'inherit',
    shell: isWin,
  });

  child.on('exit', (code) => {
    console.log(`[${name}] exited with code ${code}`);
  });

  return child;
}

console.log('Starting AI Calling Agent (Backend :5000 + Frontend :5173)...');
const backend = launch('backend', 'backend');
const frontend = launch('frontend', 'frontend');

process.on('SIGINT', () => {
  backend.kill();
  frontend.kill();
  process.exit(0);
});
