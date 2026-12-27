/**
 * Secure interactive CLI script to configure your exclusive single primary
 * administrator account for Local Auth Mode (SQLite + bcrypt + JWT).
 *
 * Writes ADMIN_EMAIL and bcrypt-hashed ADMIN_PASSWORD_HASH directly into
 * server/.env so your plaintext password is NEVER stored in source code or chat.
 *
 * Usage:
 *   npm run admin:setup --prefix server
 */
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, '../../.env');

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) =>
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    })
  );
}

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const onData = (char) => {
      const s = char.toString();
      if (s === '\n' || s === '\r' || s === '\u0004') {
        process.stdin.removeListener('data', onData);
      } else {
        process.stdout.clearLine?.(0);
        process.stdout.cursorTo?.(0);
        process.stdout.write(question + '*'.repeat(rl.line.length));
      }
    };
    process.stdin.on('data', onData);
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });
}

function upsertEnv(content, key, value) {
  const regex = new RegExp(`^${key}=.*$`, 'm');
  const line = `${key}=${value}`;
  if (regex.test(content)) {
    return content.replace(regex, line);
  }
  return `${content.trimEnd()}\n${line}\n`;
}

async function run() {
  console.log('\nCreatorOS.ai — Exclusive Local Admin Setup\n');
  const email = (await ask('Admin Email: ')).toLowerCase();
  if (!email.includes('@')) {
    console.error('Invalid email address.');
    process.exit(1);
  }

  const password = await askHidden('Admin Password (min 8 chars, hidden): ');
  if (!password || password.length < 8) {
    console.error('Password must be at least 8 characters.');
    process.exit(1);
  }

  const hash = await bcrypt.hash(password, 12);

  let envContent = '';
  if (fs.existsSync(envPath)) {
    envContent = fs.readFileSync(envPath, 'utf8');
  } else {
    const examplePath = path.resolve(__dirname, '../../.env.example');
    envContent = fs.existsSync(examplePath) ? fs.readFileSync(examplePath, 'utf8') : '';
  }

  envContent = upsertEnv(envContent, 'ADMIN_EMAIL', email);
  envContent = upsertEnv(envContent, 'ADMIN_PASSWORD_HASH', hash);
  envContent = upsertEnv(envContent, 'ADMIN_PASSWORD', '');
  fs.writeFileSync(envPath, envContent, { mode: 0o600 });

  console.log(`\nSaved exclusive admin config for ${email} (bcrypt hash) into server/.env.`);
  console.log('Restart the backend server to apply the updated credentials.\n');
}

run().catch((err) => {
  console.error('Setup failed:', err.message);
  process.exit(1);
});
