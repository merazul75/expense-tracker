import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const androidDir = join(root, 'android');
const packagePath = join(root, 'package.json');
const lockPath = join(root, 'package-lock.json');
const gradlePath = join(androidDir, 'app', 'build.gradle');

const originals = {
  package: readFileSync(packagePath, 'utf8'),
  lock: readFileSync(lockPath, 'utf8'),
  gradle: readFileSync(gradlePath, 'utf8'),
};

const packageData = JSON.parse(originals.package);
const versionMatch = String(packageData.version).match(/^(\d+)\.(\d+)\.(\d+)$/);
if (!versionMatch) throw new Error(`Invalid app version: ${packageData.version}`);

const nextVersion = `${versionMatch[1]}.${versionMatch[2]}.${Number(versionMatch[3]) + 1}`;
const codeMatch = originals.gradle.match(/versionCode\s+(\d+)/);
if (!codeMatch) throw new Error('Android versionCode was not found.');
const nextVersionCode = Number(codeMatch[1]) + 1;

const lockData = JSON.parse(originals.lock);
packageData.version = nextVersion;
lockData.version = nextVersion;
if (lockData.packages?.['']) lockData.packages[''].version = nextVersion;

const nextGradle = originals.gradle
  .replace(/versionCode\s+\d+/, `versionCode ${nextVersionCode}`)
  .replace(/versionName\s+"[^"]+"/, `versionName "${nextVersion}"`);

const childEnv = {
  ...process.env,
  JAVA_HOME: 'C:\\Program Files\\Android\\Android Studio\\jbr',
  ANDROID_HOME: join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk'),
};

function run(command, args, cwd = root) {
  const executable = process.platform === 'win32' ? (process.env.ComSpec || 'cmd.exe') : command;
  const executableArgs = process.platform === 'win32'
    ? ['/d', '/s', '/c', [command, ...args].map(value => /\s/.test(value) ? `"${value}"` : value).join(' ')]
    : args;
  const result = spawnSync(executable, executableArgs, {
    cwd,
    env: childEnv,
    stdio: 'inherit',
  });
  if (result.status !== 0) throw new Error(`${command} failed with exit code ${result.status ?? 'unknown'}.`);
}

try {
  writeFileSync(packagePath, `${JSON.stringify(packageData, null, 2)}\n`);
  writeFileSync(lockPath, `${JSON.stringify(lockData, null, 2)}\n`);
  writeFileSync(gradlePath, nextGradle);

  console.log(`\nBuilding Expense Tracker v${nextVersion} (versionCode ${nextVersionCode})...\n`);
  run('npm.cmd', ['run', 'build']);
  run('npx.cmd', ['cap', 'sync', 'android']);
  run('gradlew.bat', ['assembleRelease'], androidDir);

  const outputDir = join(androidDir, 'app', 'build', 'outputs', 'apk', 'release');
  const source = ['app-release.apk', 'app-release-unsigned.apk']
    .map(name => join(outputDir, name))
    .find(existsSync);
  if (!source) throw new Error('Gradle finished, but no release APK was found.');

  mkdirSync(outputDir, { recursive: true });
  const destination = join(outputDir, `ExpenseTracker-v${nextVersion}.apk`);
  copyFileSync(source, destination);

  console.log(`\nRelease created: ${destination}`);
} catch (error) {
  writeFileSync(packagePath, originals.package);
  writeFileSync(lockPath, originals.lock);
  writeFileSync(gradlePath, originals.gradle);
  console.error(`\nRelease failed; version changes were rolled back.\n${error.message}`);
  process.exit(1);
}
