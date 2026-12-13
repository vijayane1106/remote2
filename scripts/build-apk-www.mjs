import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const distBrowser = resolve(process.cwd(), 'dist/app/browser');
const wwwDir = resolve(process.cwd(), 'www');

if (!existsSync(distBrowser)) {
  console.error('Missing dist/app/browser — run `ng build --configuration apk` first.');
  process.exit(1);
}

rmSync(wwwDir, { recursive: true, force: true });
mkdirSync(wwwDir, { recursive: true });
cpSync(distBrowser, wwwDir, { recursive: true });
console.log(`Synced static APK web bundle to ${wwwDir}`);
