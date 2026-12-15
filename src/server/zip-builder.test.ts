import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { collectDirectoryEntries, createZipFromEntries } from './zip-builder';

test('Web APK ZIP generator packs index.html and config.xml cleanly at ZIP root', () => {
  const root = process.cwd();
  const wwwDir = resolve(root, 'www');
  assert.equal(existsSync(join(wwwDir, 'index.html')), true);

  const entries = collectDirectoryEntries(wwwDir);
  entries.push({ name: 'config.xml', data: readFileSync(resolve(root, 'config.xml')) });
  const zipBuf = createZipFromEntries(entries);
  assert.equal(zipBuf.subarray(0, 4).toString('hex'), '504b0304');

  const tmpZip = join(tmpdir(), 'test-web-apk.zip');
  writeFileSync(tmpZip, zipBuf);
  try {
    const listing = execFileSync('unzip', ['-l', tmpZip], { encoding: 'utf8' });
    assert.match(listing, /\bindex\.html\b/);
    assert.match(listing, /\bmain\.js\b/);
    assert.match(listing, /\bconfig\.xml\b/);
    execFileSync('unzip', ['-t', tmpZip], { stdio: 'ignore' });
  } finally {
    rmSync(tmpZip, { force: true });
  }
});

test('Flutter APK ZIP generator packs pubspec.yaml, lib/main.dart, and complete android Gradle files at ZIP root', () => {
  const flutterDir = resolve(process.cwd(), 'flutter_app');
  const entries = collectDirectoryEntries(flutterDir);
  const zipBuf = createZipFromEntries(entries);

  const tmpZip = join(tmpdir(), 'test-flutter-apk.zip');
  writeFileSync(tmpZip, zipBuf);
  try {
    const listing = execFileSync('unzip', ['-l', tmpZip], { encoding: 'utf8' });
    assert.match(listing, /\bpubspec\.yaml\b/);
    assert.match(listing, /\blib\/main\.dart\b/);
    assert.match(listing, /\bandroid\/build\.gradle\b/);
    assert.match(listing, /\bandroid\/app\/build\.gradle\b/);
    assert.match(listing, /\bandroid\/app\/src\/main\/kotlin\/com\/lanremote\/offline_tv_remote\/MainActivity\.kt\b/);
    execFileSync('unzip', ['-t', tmpZip], { stdio: 'ignore' });
  } finally {
    rmSync(tmpZip, { force: true });
  }
});
