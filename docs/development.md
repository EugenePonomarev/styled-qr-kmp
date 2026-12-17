# Build, tests and release

> Part of the [Styled QR KMP documentation](../README.md). Related: [Parity](parity.md) · [README](../README.md).

## Build

Use JDK 17 and Gradle 8.13. The repository includes the Gradle Wrapper:

```bash
./gradlew \
  :qrcode-core:jvmTest \
  :qrcode-core:testDebugUnitTest \
  :qrcode-core:jsBrowserTest \
  :qrcode-web:jsBrowserTest \
  :qrcode-android-view:testDebugUnitTest \
  :qrcode-compose:assembleDebug

./gradlew \
  :qrcode-core:apiCheck \
  :qrcode-android-view:apiCheck \
  :qrcode-compose:apiCheck \
  :qrcode-web:verifyJsNpmPackage \
  :qrcode-web:packJsPackage
npm --prefix tests/web-typescript test
./gradlew checkVersionedDocs
```

The TypeScript consumer installs the packed npm archive into a temporary
workspace, compiles with strict type checking, and runs API checks against
the installed package.

Frozen parity fixtures are shared by the core tests, Web tests and TypeScript
consumer. They cover complete matrices, function and locator markers, and
encoding/decoding metadata.

Regenerate fixtures with `node scripts/update-qr-parity-fixtures.mjs` only
when intentionally updating the recorded encoding contract. Build the Web
package first and review the generated changes. Normal tests and CI do not
regenerate fixtures.

iOS rendering and Swift interoperability require macOS and Xcode. Run the
repository's macOS verification job in addition to the checks above.

On macOS with Xcode and an installed iOS simulator, verify the native API with:

```bash
# Use iosX64Test on an Intel Mac.
./gradlew --no-configuration-cache :qrcode-core:iosSimulatorArm64Test
./gradlew --no-configuration-cache :qrcode-core:assembleStyledQrKmpReleaseXCFramework
bash scripts/verify-ios-swift-api.sh
bash scripts/test-ios-swift-api.sh
```

The Swift test script copies the built XCFramework into the local test package
under `tests/ios-swift` and runs XCTest on an available iPhone simulator.
This package is test infrastructure, not a published Swift Package dependency.

The QR encoder, QR matrix decoder, SVG renderer, Android View, and UIKit renderer have no
third-party QR-generation or QR-decoding dependency. Gradle and the Kotlin
Multiplatform/Android plugins are build tools; the optional `qrcode-compose` module adds AndroidX
Compose UI solely to expose a Compose API.

## Release a new version

1. Set `VERSION_NAME` in `gradle.properties`.
2. Run `./gradlew updateVersionedDocs` to regenerate `README.md`
   and `StyledQrKmp.podspec`.
3. Update `CHANGELOG.md` and include the source changes, templates,
   and generated documentation in a pull request.
4. Merge after the `Verify` workflow succeeds, then wait for verification
   of the resulting `main` commit.
5. Create and push a matching tag, such as the current `VERSION_NAME`,
   from that verified commit. The tag must not have a `v` prefix.

Pushing the tag starts `.github/workflows/release.yml`:

- `native-ios` builds the XCFramework, checks the Swift API, runs Swift XCTest, creates
  the GitHub Release, and validates the published CocoaPods artifact.
- After `native-ios` succeeds, `npm-web` tests and packages the Web adapter
  and publishes `styled-qr-kmp-web` to npm.
- After `native-ios` succeeds, `maven-central` uploads signed Kotlin Multiplatform
  and Android publications to the Central Portal. Review the deployment and
  select **Publish** after validation.

### Maven Central release checklist

- Verify ownership of `io.github.eugeneponomarev` in the Central Portal.
  Set `MAVEN_CENTRAL_USERNAME` and `MAVEN_CENTRAL_PASSWORD` to a Portal token pair.
- Publish the public PGP key. Configure the armored private signing key as
  `GPG_KEY_CONTENTS` and its passphrase as `SIGNING_PASSWORD` in Actions secrets.
  Set `SIGNING_KEY_ID` when selecting a signing subkey.
- Wait for the unsigned macOS Maven Local check in Verify. It checks the root
  metadata, target artifacts, POMs and internal dependency coordinates.
  For each Android AAR it also checks for nonempty sources and Javadoc JARs.
  The same job runs `verifyConsumers` from `tests/maven-consumer` against that
  repository. It assembles Android View and Compose debug APKs, runs JVM
  round trips and parses SVG output. It also checks all three dependency graphs.
  It does not exercise the real token, signing key or Portal validation.
- Use a new version for each release. Once it is published, test
  `io.github.eugeneponomarev:qrcode-core:<version>`, `qrcode-android-view`
  and `qrcode-compose` in an external app with `google()` and `mavenCentral()`.
  Update the installation guide and README template after confirming availability.
### Retry one release channel

Before retrying, check the existing deployment in Central Portal or the package
version on npm. If Central already validated the deployment, review it there.
Do not upload a duplicate or recreate the tag.

1. In GitHub Actions, select **Create release** and **Run workflow** on `main`.
2. Enter the existing tag without a `v` prefix. Start with `validate-only`.
   This checks the tag, its ancestry in main and its own `VERSION_NAME`.
   It does not build artifacts, test credentials or contact Central.
3. Check the logged commit against the original release. Run again with the same
   tag and choose exactly one channel:
   - `maven-central` signs and uploads to Central Portal for manual review.
   - `npm-web` publishes the web package directly to npm.

Manual runs skip iOS and GitHub Release creation. Tag pushes still run both
channels after iOS succeeds. Runs for the same tag are serialized. A new run
rebuilds the tagged sources, so fixes to library code require a new tag.

### Verify each release channel

1. Check the GitHub Release for the XCFramework ZIP and its SHA-256 file.
   Verify the checksum and confirm the published podspec passed lint.
2. Confirm `npm-web` succeeded and run
   `npm view styled-qr-kmp-web@<version> version` with the release version.
3. Request the new tag on JitPack and check its build log.
4. After publishing in Central Portal, check the actual repository before
   updating the README. For example, replace both version placeholders in
   `https://repo1.maven.org/maven2/io/github/eugeneponomarev/qrcode-core/<version>/qrcode-core-<version>.pom`.
   Allow time for replication and verify all three modules in a clean project.
5. Once dependency resolution succeeds, update the README template, regenerate
   the README, add the Central badge, and update installation, positioning and
   comparison pages together.

### Other channels

Automatic npm publication requires a Trusted Publisher configured for
`EugenePonomarev/styled-qr-kmp`, workflow `release.yml`,
with direct `npm publish` allowed.

JitPack builds the Android/JVM artifacts from the same public tag
when that version is first requested.
