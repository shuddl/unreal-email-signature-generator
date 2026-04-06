/**
 * Expo Config Plugin: copy assets/PrivacyInfo.xcprivacy into the iOS app
 * bundle at prebuild time and register it in the Xcode project so the
 * App Store accepts the build.
 *
 * Apple requires a privacy manifest for all new submissions since
 * Spring 2024. Without this plugin the file would have to be added by
 * hand after every `expo prebuild`, which silently breaks CI.
 *
 * Usage: referenced from app.json under expo.plugins.
 */

const fs = require('fs');
const path = require('path');
const { withDangerousMod, withXcodeProject, IOSConfig } = require('expo/config-plugins');

const PRIVACY_MANIFEST_FILENAME = 'PrivacyInfo.xcprivacy';
const SOURCE_RELATIVE = path.join('assets', PRIVACY_MANIFEST_FILENAME);

const withPrivacyManifest = (config) => {
  // Step 1: copy the file into ios/<projectName>/ at prebuild.
  config = withDangerousMod(config, [
    'ios',
    async (cfg) => {
      const projectName = cfg.modRequest.projectName;
      if (!projectName) return cfg;

      const sourcePath = path.join(cfg.modRequest.projectRoot, SOURCE_RELATIVE);
      if (!fs.existsSync(sourcePath)) {
        // Surface the error loudly — silent skip would let App Store
        // submissions fail with no local signal.
        throw new Error(
          `[with-privacy-manifest] Missing ${SOURCE_RELATIVE}. Create it before running prebuild.`,
        );
      }

      const targetDir = path.join(cfg.modRequest.platformProjectRoot, projectName);
      fs.mkdirSync(targetDir, { recursive: true });
      const targetPath = path.join(targetDir, PRIVACY_MANIFEST_FILENAME);
      fs.copyFileSync(sourcePath, targetPath);

      return cfg;
    },
  ]);

  // Step 2: register the file in the Xcode project so it actually gets
  // bundled into the .app — copying alone is not enough.
  config = withXcodeProject(config, (cfg) => {
    const project = cfg.modResults;
    const projectName = cfg.modRequest.projectName;
    if (!projectName) return cfg;

    const filePath = `${projectName}/${PRIVACY_MANIFEST_FILENAME}`;
    const groupName = projectName;

    // Avoid duplicate references on repeat prebuilds.
    const existing = project.pbxFileReferenceSection
      ? Object.values(project.pbxFileReferenceSection).find(
          (entry) =>
            typeof entry === 'object' &&
            entry &&
            'path' in entry &&
            (entry.path === PRIVACY_MANIFEST_FILENAME ||
              entry.path === `"${PRIVACY_MANIFEST_FILENAME}"`),
        )
      : undefined;
    if (existing) return cfg;

    IOSConfig.XcodeUtils.addResourceFileToGroup({
      filepath: filePath,
      groupName,
      project,
      isBuildFile: true,
      verbose: false,
    });

    return cfg;
  });

  return config;
};

module.exports = withPrivacyManifest;
