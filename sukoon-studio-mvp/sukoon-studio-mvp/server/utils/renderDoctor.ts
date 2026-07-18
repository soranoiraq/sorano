import { spawnSync } from 'node:child_process';
import { config } from '../config.js';
for (const command of [config.ffmpegPath, config.ffprobePath]) {
  const result = spawnSync(command, ['-version'], { encoding: 'utf8' });
  console.log(`${command}: ${result.status === 0 ? 'OK' : 'MISSING'}`);
  if (result.status !== 0) process.exitCode = 1;
}
