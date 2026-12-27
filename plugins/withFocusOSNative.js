const fs = require('fs');
const path = require('path');
const {
  createRunOncePlugin,
  withAndroidColors,
  withAndroidManifest,
  withDangerousMod,
  withMainApplication,
  withStringsXml,
} = require('@expo/config-plugins');

const PLUGIN_NAME = 'with-focusos-native';
const PLUGIN_VERSION = '1.0.0';

const REQUIRED_PERMISSIONS = [
  { name: 'android.permission.FOREGROUND_SERVICE' },
  { name: 'android.permission.FOREGROUND_SERVICE_SPECIAL_USE' },
  { name: 'android.permission.POST_NOTIFICATIONS' },
  { name: 'android.permission.WAKE_LOCK' },
  { name: 'android.permission.RECEIVE_BOOT_COMPLETED' },
  { name: 'android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS' },
  { name: 'android.permission.PACKAGE_USAGE_STATS', toolsIgnore: 'ProtectedPermissions' },
  { name: 'android.permission.QUERY_ALL_PACKAGES', toolsIgnore: 'QueryAllPackagesPermission' },
  { name: 'android.permission.SYSTEM_ALERT_WINDOW' },
];

const FOCUS_COLORS = {
  focus_bg: '#F2090B10',
  focus_surface: '#121621',
  focus_border: '#232A3B',
  focus_primary: '#10B981',
  focus_primary_dim: '#1A10B981',
  focus_accent: '#38BDF8',
  focus_danger: '#F43F5E',
  focus_text_primary: '#F8FAFC',
  focus_text_secondary: '#94A3B8',
  focus_toast_bg: '#E6111827',
};

const FOCUS_STRINGS = {
  accessibility_service_label: 'FocusOS App & Shorts Blocker',
  accessibility_service_description:
    'Monitors active app windows locally on your device to automatically close YouTube Shorts and Instagram Reels (without blocking normal YouTube videos) and block selected distracting apps while your study timer or Strict Focus schedule is active. Zero data leaves your device.',
  timer_channel_name: 'Active Study Timer',
  timer_channel_description:
    'Shows your running GATE, DSA, or CSE study stopwatch with quick Pause, Resume, Stop, and Switch Subject controls.',
};

const QUERY_PACKAGES = ['com.google.android.youtube', 'com.instagram.android'];

function copyDirRecursive(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

/**
 * 1. Copy native-android Kotlin sources and XML resources into android/app/src/main.
 */
function withCopyNativeFiles(config) {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const projectRoot = modConfig.modRequest.projectRoot;
      const sourceRoot = path.join(projectRoot, 'native-android');
      const androidMain = path.join(modConfig.modRequest.platformProjectRoot, 'app', 'src', 'main');

      copyDirRecursive(path.join(sourceRoot, 'java'), path.join(androidMain, 'java'));
      copyDirRecursive(path.join(sourceRoot, 'res', 'drawable'), path.join(androidMain, 'res', 'drawable'));
      copyDirRecursive(path.join(sourceRoot, 'res', 'layout'), path.join(androidMain, 'res', 'layout'));
      copyDirRecursive(path.join(sourceRoot, 'res', 'xml'), path.join(androidMain, 'res', 'xml'));

      return modConfig;
    },
  ]);
}

const DEFAULT_COLORS = {
  splashscreen_background: '#0A0E17',
};

/**
 * 2. Merge FocusOS overlay color tokens into res/values/colors.xml and ensure
 *    required fallback colors (e.g. splashscreen_background) exist without
 *    overwriting existing values.
 */
function withFocusColors(config) {
  return withAndroidColors(config, (modConfig) => {
    const colors = modConfig.modResults.resources.color ?? [];
    for (const [name, value] of Object.entries(DEFAULT_COLORS)) {
      if (!colors.some((item) => item.$?.name === name)) {
        colors.push({ $: { name }, _: value });
      }
    }
    for (const [name, value] of Object.entries(FOCUS_COLORS)) {
      const existing = colors.find((item) => item.$?.name === name);
      if (existing) {
        existing._ = value;
      } else {
        colors.push({ $: { name }, _: value });
      }
    }
    modConfig.modResults.resources.color = colors;
    return modConfig;
  });
}

/**
 * 3. Merge accessibility & notification strings into res/values/strings.xml.
 */
function withFocusStrings(config) {
  return withStringsXml(config, (modConfig) => {
    const strings = modConfig.modResults.resources.string ?? [];
    for (const [name, value] of Object.entries(FOCUS_STRINGS)) {
      const existing = strings.find((item) => item.$?.name === name);
      if (existing) {
        existing._ = value;
      } else {
        strings.push({ $: { name }, _: value });
      }
    }
    modConfig.modResults.resources.string = strings;
    return modConfig;
  });
}

/**
 * 4. Patch AndroidManifest.xml with permissions, queries, services, and boot receiver.
 */
function withFocusManifest(config) {
  return withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;
    manifest.$ = manifest.$ || {};
    if (!manifest.$['xmlns:tools']) {
      manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    }

    // Permissions
    manifest['uses-permission'] = manifest['uses-permission'] || [];
    for (const perm of REQUIRED_PERMISSIONS) {
      const existing = manifest['uses-permission'].find(
        (p) => p.$?.['android:name'] === perm.name
      );
      const attrs = { 'android:name': perm.name };
      if (perm.toolsIgnore) attrs['tools:ignore'] = perm.toolsIgnore;

      if (existing) {
        Object.assign(existing.$, attrs);
      } else {
        manifest['uses-permission'].push({ $: attrs });
      }
    }

    // Package visibility queries for Shorts/Reels targets
    manifest.queries = manifest.queries || [{}];
    const queryBlock = manifest.queries[0];
    queryBlock.package = queryBlock.package || [];
    for (const pkg of QUERY_PACKAGES) {
      if (!queryBlock.package.some((p) => p.$?.['android:name'] === pkg)) {
        queryBlock.package.push({ $: { 'android:name': pkg } });
      }
    }

    const app = manifest.application?.[0];
    if (!app) return modConfig;

    app.service = app.service || [];

    // Foreground Service: StudyTimerService
    const timerServiceName = '.services.StudyTimerService';
    if (!app.service.some((s) => s.$?.['android:name'] === timerServiceName)) {
      app.service.push({
        $: {
          'android:name': timerServiceName,
          'android:enabled': 'true',
          'android:exported': 'false',
          'android:foregroundServiceType': 'specialUse',
          'android:stopWithTask': 'false',
        },
        property: [
          {
            $: {
              'android:name': 'android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE',
              'android:value':
                'Persistent user-initiated study stopwatch that tracks active GATE/DSA/CSE study sessions accurately across screen locks and app switches.',
            },
          },
        ],
      });
    }

    // Accessibility Service: AppBlockerService
    const blockerServiceName = '.services.AppBlockerService';
    if (!app.service.some((s) => s.$?.['android:name'] === blockerServiceName)) {
      app.service.push({
        $: {
          'android:name': blockerServiceName,
          'android:enabled': 'true',
          'android:exported': 'true',
          'android:label': '@string/accessibility_service_label',
          'android:permission': 'android.permission.BIND_ACCESSIBILITY_SERVICE',
        },
        'intent-filter': [
          {
            action: [
              {
                $: {
                  'android:name': 'android.accessibilityservice.AccessibilityService',
                },
              },
            ],
          },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.accessibilityservice',
              'android:resource': '@xml/accessibility_service_config',
            },
          },
        ],
      });
    }

    // Boot Receiver: StudySessionReceiver
    app.receiver = app.receiver || [];
    const receiverName = '.core.StudySessionReceiver';
    if (!app.receiver.some((r) => r.$?.['android:name'] === receiverName)) {
      app.receiver.push({
        $: {
          'android:name': receiverName,
          'android:enabled': 'true',
          'android:exported': 'true',
        },
        'intent-filter': [
          {
            action: [
              { $: { 'android:name': 'android.intent.action.BOOT_COMPLETED' } },
              { $: { 'android:name': 'android.intent.action.MY_PACKAGE_REPLACED' } },
            ],
          },
        ],
      });
    }

    return modConfig;
  });
}

/**
 * 5. Register FocusOSPackage inside MainApplication.kt (or .java fallback).
 */
function withFocusMainApplication(config) {
  return withMainApplication(config, (modConfig) => {
    let contents = modConfig.modResults.contents;
    if (contents.includes('FocusOSPackage')) {
      return modConfig;
    }

    if (modConfig.modResults.language === 'kt') {
      const kotlinAnchor = /PackageList\(this\)\.packages\.apply\s*\{/;
      if (kotlinAnchor.test(contents)) {
        contents = contents.replace(
          kotlinAnchor,
          (match) => `${match}\n              add(FocusOSPackage())`
        );
      } else {
        const altAnchor = /PackageList\(this\)\.packages/;
        contents = contents.replace(
          altAnchor,
          `PackageList(this).packages.apply {\n              add(FocusOSPackage())\n            }`
        );
      }
    } else {
      const javaAnchor = /return\s+packages;/;
      contents = contents.replace(
        javaAnchor,
        `packages.add(new FocusOSPackage());\n      return packages;`
      );
    }

    modConfig.modResults.contents = contents;
    return modConfig;
  });
}

function withFocusOSNative(config) {
  config = withCopyNativeFiles(config);
  config = withFocusColors(config);
  config = withFocusStrings(config);
  config = withFocusManifest(config);
  config = withFocusMainApplication(config);
  return config;
}

module.exports = createRunOncePlugin(withFocusOSNative, PLUGIN_NAME, PLUGIN_VERSION);
