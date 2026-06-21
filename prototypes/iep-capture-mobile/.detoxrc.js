/** @type {Detox.DetoxConfig} */
module.exports = {
  testRunner: {
    args: {
      $0: "jest",
      config: "e2e/jest.config.js",
    },
    jest: {
      setupTimeout: 120_000,
    },
  },
  // Bumped from the 10s default so that when the sync engine stalls (common
  // on RN 0.81 + new arch + Reanimated 4) Detox emits a breakdown of which
  // resource — timer, animation, network, JS queue — is still busy. Pure
  // diagnostic; no behavior change.
  session: {
    debugSynchronization: 30_000,
  },
  apps: {
    "ios.debug": {
      type: "ios.app",
      binaryPath:
        "ios/build/Build/Products/Debug-iphonesimulator/iepcapturemobile.app",
      build:
        "xcodebuild -workspace ios/iepcapturemobile.xcworkspace -scheme iepcapturemobile -configuration Debug -sdk iphonesimulator -derivedDataPath ios/build -destination 'generic/platform=iOS Simulator' build",
    },
  },
  devices: {
    simulator: {
      type: "ios.simulator",
      headless: !!process.env.CI,
      device: { type: "iPhone 17" },
    },
  },
  configurations: {
    "ios.sim.debug": {
      device: "simulator",
      app: "ios.debug",
    },
  },
  // Per-test artifacts. failing-only keeps disk usage sane; flip to "all" if
  // you want every successful step preserved too. The path placeholders are
  // documented at https://wix.github.io/Detox/docs/config/artifacts.
  artifacts: {
    rootDir: ".artifacts",
    plugins: {
      log: { enabled: true, keepOnlyFailedTestsArtifacts: false },
      screenshot: {
        enabled: true,
        shouldTakeAutomaticSnapshots: true,
        keepOnlyFailedTestsArtifacts: false,
        takeWhen: {
          testStart: false,
          testDone: true,
          testFailure: true,
          appNotReady: true,
        },
      },
      video: {
        enabled: true,
        keepOnlyFailedTestsArtifacts: true,
        simulator: { codec: "hevc" },
      },
      instruments: { enabled: false },
      uiHierarchy: "enabled",
    },
  },
};
