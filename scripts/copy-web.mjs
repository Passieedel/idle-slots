// Copies the game files into www/, the folder Capacitor packs into the iOS and Android apps.
// The game itself has no build step; this only picks the files the app needs.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'www');
const FILES = ['index.html', 'style.css', 'icon.svg', 'icons', 'manifest.webmanifest', 'privacy.html', 'js'];

rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const f of FILES) cpSync(join(root, f), join(out, f), { recursive: true });
console.log(`Copied ${FILES.length} entries to www/`);
