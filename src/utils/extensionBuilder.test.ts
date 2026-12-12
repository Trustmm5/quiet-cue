import test from 'node:test';
import assert from 'node:assert/strict';
import { buildExtensionZip, createExtensionFiles } from './extensionBuilder';
import { buildZipArchive, crc32 } from './zipBuilder';

test('crc32 matches standard IEEE 802.3 vector', () => {
  const bytes = new TextEncoder().encode('123456789');
  assert.equal(crc32(bytes), 0xcbf43926);
});

test('buildZipArchive emits valid PKZIP signatures and EOCD entry count', () => {
  const archive = buildZipArchive([
    { name: 'hello.txt', data: 'world' },
    { name: 'sub/data.json', data: '{"ok":true}' },
  ]);

  const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);
  // Local file header signature PK\x03\x04
  assert.equal(view.getUint32(0, true), 0x04034b50);
  // End of central directory signature PK\x05\x06
  const eocdOffset = archive.byteLength - 22;
  assert.equal(view.getUint32(eocdOffset, true), 0x06054b50);
  assert.equal(view.getUint16(eocdOffset + 8, true), 2);
  assert.equal(view.getUint16(eocdOffset + 10, true), 2);
});

test('createExtensionFiles produces valid MV3 manifest with injected serverOrigin and roomCode', () => {
  const files = createExtensionFiles({
    serverOrigin: 'https://quietcue.example.com/',
    roomCode: 'ab 99x',
  });

  const manifestEntry = files.find((f) => f.name === 'manifest.json');
  assert.ok(manifestEntry);
  const manifest = JSON.parse(String(manifestEntry.data)) as {
    manifest_version: number;
    permissions: string[];
    host_permissions: string[];
    side_panel: { default_path: string };
  };

  assert.equal(manifest.manifest_version, 3);
  assert.ok(manifest.permissions.includes('sidePanel'));
  assert.ok(manifest.host_permissions.includes('https://quietcue.example.com/*'));
  assert.equal(manifest.side_panel.default_path, 'sidepanel.html');

  const sidepanelJs = files.find((f) => f.name === 'sidepanel.js');
  assert.ok(sidepanelJs);
  assert.match(String(sidepanelJs.data), /https:\/\/quietcue\.example\.com/);
  assert.match(String(sidepanelJs.data), /AB99X/);
});

test('buildExtensionZip packages all 7 extension files cleanly', () => {
  const zipBytes = buildExtensionZip({
    serverOrigin: 'http://localhost:3000',
    roomCode: 'XYZ123',
  });
  const view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
  const eocdOffset = zipBytes.byteLength - 22;
  assert.equal(view.getUint32(eocdOffset, true), 0x06054b50);
  assert.equal(view.getUint16(eocdOffset + 8, true), 7);
});
