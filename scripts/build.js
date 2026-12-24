#!/usr/bin/env node
/**
 * Cross-platform Electron Builder orchestrator for TrackMyProgress.
 *
 * Usage:
 *   node scripts/build.js current   # Builds for the current host OS
 *   node scripts/build.js win       # Builds Windows x64 NSIS -> release/windows/
 *   node scripts/build.js mac       # Builds macOS x64 & arm64 DMG + ZIP -> release/mac/
 *   node scripts/build.js all       # Builds both (macOS only on macOS host)
 *
 * Flags:
 *   --publish                       # Passes --publish always to electron-builder (requires GH_TOKEN)
 */

const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const mode = args.find((a) => !a.startsWith('-')) || 'current';
const shouldPublish = args.includes('--publish');
const isWinHost = process.platform === 'win32';
const isMacHost = process.platform === 'darwin';

const npxCmd = isWinHost ? 'npx.cmd' : 'npx';
const npmCmd = isWinHost ? 'npm.cmd' : 'npm';

function run(cmd, cmdArgs, extraEnv = {}) {
  const result = spawnSync(cmd, cmdArgs, {
    cwd: ROOT,
    stdio: 'inherit',
    shell: isWinHost,
    env: { ...process.env, ...extraEnv },
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    process.exit(result.status || 1);
  }
}

function hasAppleSigningCredentials() {
  return Boolean(process.env.CSC_LINK || process.env.CSC_NAME);
}

function hasAppleNotarizationCredentials() {
  const hasAppleId =
    Boolean(process.env.APPLE_ID) &&
    Boolean(process.env.APPLE_APP_SPECIFIC_PASSWORD) &&
    Boolean(process.env.APPLE_TEAM_ID);
  const hasApiKey =
    Boolean(process.env.APPLE_API_KEY) &&
    Boolean(process.env.APPLE_API_KEY_ID) &&
    Boolean(process.env.APPLE_API_ISSUER);
  const hasKeychain =
    Boolean(process.env.APPLE_KEYCHAIN_PROFILE);
  return hasAppleId || hasApiKey || hasKeychain;
}

function writeTempBuilderConfig(overrides) {
  const tmpFile = path.join(os.tmpdir(), `trackmyprogress-builder-${Date.now()}-${Math.random().toString(16).slice(2)}.json`);
  const baseConfigPath = path.join(ROOT, 'electron-builder.yml');
  const config = {
    extends: baseConfigPath,
    ...overrides,
  };
  fs.writeFileSync(tmpFile, JSON.stringify(config, null, 2), 'utf-8');
  return tmpFile;
}

function buildAppSources() {
  console.log('\n[TrackMyProgress] Compiling Electron and React production bundles...');
  run(npmCmd, ['run', 'build:app']);
}

function buildWindowsNativeHelper() {
  const outDir = path.join(ROOT, 'native', 'windows', 'build');
  const outExe = path.join(outDir, 'TrackMyProgressMonitor.exe');
  const srcFile = path.join(ROOT, 'native', 'windows', 'TrackMyProgressMonitor.cs');
  const csc = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';
  const wpf = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\WPF';

  if (!fs.existsSync(csc)) {
    throw new Error('Windows C# compiler (csc.exe) not found at ' + csc);
  }

  fs.mkdirSync(outDir, { recursive: true });
  console.log('\n[TrackMyProgress] Compiling native Windows activity monitor helper...');
  const res = spawnSync(
    csc,
    [
      '/nologo',
      '/target:exe',
      '/platform:x64',
      '/optimize+',
      `/out:${outExe}`,
      `/reference:${path.join(wpf, 'UIAutomationClient.dll')}`,
      `/reference:${path.join(wpf, 'UIAutomationTypes.dll')}`,
      `/reference:${path.join(wpf, 'WindowsBase.dll')}`,
      srcFile,
    ],
    { cwd: ROOT, stdio: 'inherit' }
  );
  if (res.error) throw res.error;
  if (res.status !== 0) {
    throw new Error('Failed to compile native Windows activity monitor helper.');
  }
}

function buildMacNativeHelper() {
  const outDir = path.join(ROOT, 'native', 'macos', 'build');
  const outBin = path.join(outDir, 'TrackMyProgressMonitor');
  const srcFile = path.join(ROOT, 'native', 'macos', 'TrackMyProgressMonitor.swift');

  fs.mkdirSync(outDir, { recursive: true });
  console.log('\n[TrackMyProgress] Compiling native macOS Swift activity monitor helper...');

  // Attempt universal (arm64 + x64) binary first, falling back to host arch
  const arm64Bin = path.join(outDir, 'TrackMyProgressMonitor-arm64');
  const x64Bin = path.join(outDir, 'TrackMyProgressMonitor-x64');
  const commonFlags = ['-O', '-framework', 'AppKit', '-framework', 'ApplicationServices'];

  const rArm = spawnSync('swiftc', [...commonFlags, '-target', 'arm64-apple-macos11.0', srcFile, '-o', arm64Bin], {
    cwd: ROOT,
    stdio: 'inherit',
  });
  const rX64 = spawnSync('swiftc', [...commonFlags, '-target', 'x86_64-apple-macos11.0', srcFile, '-o', x64Bin], {
    cwd: ROOT,
    stdio: 'inherit',
  });

  if (rArm.status === 0 && rX64.status === 0) {
    const lipoRes = spawnSync('lipo', ['-create', arm64Bin, x64Bin, '-output', outBin], {
      cwd: ROOT,
      stdio: 'inherit',
    });
    fs.rmSync(arm64Bin, { force: true });
    fs.rmSync(x64Bin, { force: true });
    if (lipoRes.status === 0) {
      fs.chmodSync(outBin, 0o755);
      return;
    }
  }

  // Fallback: host architecture
  fs.rmSync(arm64Bin, { force: true });
  fs.rmSync(x64Bin, { force: true });
  run('swiftc', [...commonFlags, srcFile, '-o', outBin]);
  fs.chmodSync(outBin, 0o755);
}

function buildWindows() {
  buildWindowsNativeHelper();
  console.log('\n[TrackMyProgress] Packaging Windows x64 NSIS installer -> release/windows/');
  const outDir = path.join('release', 'windows');
  const cfgPath = writeTempBuilderConfig({
    directories: {
      output: outDir,
      buildResources: 'build',
    },
  });

  try {
    const ebArgs = ['electron-builder', '--win', 'nsis', '--x64', '--config', cfgPath];
    if (shouldPublish) {
      ebArgs.push('--publish', 'always');
    }
    run(npxCmd, ebArgs);
  } finally {
    if (fs.existsSync(cfgPath)) fs.unlinkSync(cfgPath);
  }
}

function buildMac() {
  if (!isMacHost) {
    console.warn(
      '\n[TrackMyProgress] Skipping macOS build: macOS DMG packaging, native SQLite arm64/x64 rebuilds, code signing, and notarization require a macOS host (or a macOS CI runner such as GitHub Actions macos-latest).'
    );
    return false;
  }

  buildMacNativeHelper();
  console.log('\n[TrackMyProgress] Packaging macOS (x64 & arm64) DMG + ZIP -> release/mac/');
  const outDir = path.join('release', 'mac');
  const signingEnabled = hasAppleSigningCredentials();
  const notarizeEnabled = signingEnabled && hasAppleNotarizationCredentials();

  if (!signingEnabled) {
    console.log(
      '[TrackMyProgress] No Apple Developer ID certificate detected (CSC_LINK / CSC_NAME). Building unsigned macOS development artifacts.'
    );
  } else if (!notarizeEnabled) {
    console.log(
      '[TrackMyProgress] Signing certificate detected, but no notarization credentials found (APPLE_ID / APPLE_API_KEY / APPLE_KEYCHAIN_PROFILE). Skipping notarization.'
    );
  } else {
    console.log('[TrackMyProgress] Apple signing and notarization credentials detected.');
  }

  const cfgPath = writeTempBuilderConfig({
    directories: {
      output: outDir,
      buildResources: 'build',
    },
    mac: {
      notarize: notarizeEnabled,
    },
  });

  const extraEnv = signingEnabled ? {} : { CSC_IDENTITY_AUTO_DISCOVERY: 'false' };

  try {
    const ebArgs = ['electron-builder', '--mac', 'dmg', 'zip', '--x64', '--arm64', '--config', cfgPath];
    if (shouldPublish) {
      ebArgs.push('--publish', 'always');
    }
    run(npxCmd, ebArgs, extraEnv);
  } finally {
    if (fs.existsSync(cfgPath)) fs.unlinkSync(cfgPath);
  }

  return true;
}

switch (mode) {
  case 'current':
    buildAppSources();
    if (isMacHost) {
      buildMac();
    } else if (isWinHost) {
      buildWindows();
    } else {
      console.error(`Unsupported build host platform: ${process.platform}. Use build:win or build:mac.`);
      process.exit(1);
    }
    break;

  case 'win':
    buildAppSources();
    buildWindows();
    break;

  case 'mac':
    if (!isMacHost) {
      console.error(
        '[TrackMyProgress] macOS builds (.dmg, code signing, notarization, and better-sqlite3 rebuilds for macOS x64/arm64) must be run on macOS.'
      );
      process.exit(1);
    }
    buildAppSources();
    buildMac();
    break;

  case 'all':
    buildAppSources();
    buildWindows();
    buildMac();
    break;

  default:
    console.error(`Unknown build target "${mode}". Expected: current, win, mac, or all.`);
    process.exit(1);
}
