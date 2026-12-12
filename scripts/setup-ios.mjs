import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const iosDir = join(root, 'ios');
const appDir = join(iosDir, 'App');
const appSrcDir = join(appDir, 'App');
const bootstrap = process.argv.includes('--bootstrap');

const CUSTOM_PATHS = [
  'AppDelegate.swift',
  'RiffAudioPlugin.swift',
  'Info.plist',
  'Base.lproj/Main.storyboard',
  'Base.lproj/LaunchScreen.storyboard',
  'Assets.xcassets',
];

function patchPodfile(podfilePath) {
  if (!existsSync(podfilePath)) return;
  let txt = readFileSync(podfilePath, 'utf8');
  if (!txt.includes("CODE_SIGNING_ALLOWED")) {
    txt = txt.replace(
      /post_install do \|installer\|\s*\n/,
      `post_install do |installer|\n  installer.pods_project.targets.each do |target|\n    target.build_configurations.each do |config|\n      config.build_settings['CODE_SIGNING_ALLOWED'] = 'NO'\n      config.build_settings['CODE_SIGNING_REQUIRED'] = 'NO'\n      config.build_settings['CODE_SIGNING_IDENTITY'] = ''\n    end\n  end\n`
    );
    writeFileSync(podfilePath, txt);
  }
}

function patchPbxproj(pbxPath) {
  if (!existsSync(pbxPath)) return;
  let txt = readFileSync(pbxPath, 'utf8');
  if (!txt.includes('RiffAudioPlugin.swift')) {
    const buildId = '9548141C22F4B85A00D314F7';
    const fileId = '9548141B22F4B85A00D314F7';
    const refMatch = txt.match(/([A-F0-9]{24})[^=\n]*=\s*\{isa = PBXFileReference;[^}]*path = AppDelegate\.swift;/);
    const appDelegateRef = refMatch ? refMatch[1] : null;
    txt = txt.replace(
      /(isa = PBXBuildFile; fileRef = [^;]+; \};?\s*\n)/,
      `$1\t\t${buildId} = {isa = PBXBuildFile; fileRef = ${fileId}; };\n`
    );
    txt = txt.replace(
      /(isa = PBXFileReference; [^}]*path = AppDelegate\.swift; [^}]+\};\s*\n)/,
      `$1\t\t${fileId} = {isa = PBXFileReference; lastKnownFileType = sourcecode.swift; name = RiffAudioPlugin.swift; path = App/RiffAudioPlugin.swift; sourceTree = SOURCE_ROOT; };\n`
    );
    if (appDelegateRef) {
      txt = txt.replace(
        new RegExp(`(${appDelegateRef}[^,\\n]*,\\s*\\n)`),
        `$1\t\t\t\t${fileId},\n`
      );
    }
    txt = txt.replace(
      /(isa = PBXSourcesBuildPhase;[\s\S]*?files = \(\s*\n)/,
      `$1\t\t\t\t${buildId},\n`
    );
  }
  const pkgVersion = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version || '0.1.0';
  txt = txt.replace(/PRODUCT_BUNDLE_IDENTIFIER = [^;]+;/g, 'PRODUCT_BUNDLE_IDENTIFIER = io.github.rootscripts.riff;');
  txt = txt.replace(/IPHONEOS_DEPLOYMENT_TARGET = [^;]+;/g, 'IPHONEOS_DEPLOYMENT_TARGET = 15.0;');
  txt = txt.replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${pkgVersion};`);
  writeFileSync(pbxPath, txt);
}

if (bootstrap) {
  const backup = mkdtempSync(join(tmpdir(), 'riff-ios-'));
  try {
    for (const rel of CUSTOM_PATHS) {
      const src = join(appSrcDir, rel);
      if (existsSync(src)) cpSync(src, join(backup, rel), { recursive: true });
    }
    rmSync(iosDir, { recursive: true, force: true });
    execFileSync('npx', ['cap', 'add', 'ios', '--packagemanager', 'CocoaPods'], { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' });
    for (const rel of CUSTOM_PATHS) {
      const bak = join(backup, rel);
      const dst = join(appSrcDir, rel);
      if (existsSync(bak)) {
        rmSync(dst, { recursive: true, force: true });
        cpSync(bak, dst, { recursive: true, force: true });
      }
    }
  } finally {
    rmSync(backup, { recursive: true, force: true });
  }
}

function patchInfoPlist(plistPath) {
  if (!existsSync(plistPath)) return;
  let txt = readFileSync(plistPath, 'utf8');
  if (!txt.includes('<key>UIBackgroundModes</key>')) {
    txt = txt.replace(
      /<\/dict>\s*<\/plist>/,
      `\t<key>UIBackgroundModes</key>\n\t<array>\n\t\t<string>audio</string>\n\t</array>\n</dict>\n</plist>`
    );
    writeFileSync(plistPath, txt);
  }
}

patchPodfile(join(appDir, 'Podfile'));
patchPbxproj(join(appDir, 'App.xcodeproj', 'project.pbxproj'));
patchInfoPlist(join(appSrcDir, 'Info.plist'));
