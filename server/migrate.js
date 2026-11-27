import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrate } from './repository.js';

export { migrate };

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await migrate();
    console.log('Demo database setup completed.');
  } catch {
    // Connection failures can contain credentials. Do not print the raw error.
    console.error('Demo database setup failed. Check the database configuration and try again.');
    process.exitCode = 1;
  }
}
