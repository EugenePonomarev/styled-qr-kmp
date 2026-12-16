# Maven consumer tests

Run from the library checkout with JDK 17 and Android SDK 36. Set ANDROID_HOME
when the SDK path is only configured in the parent build's local.properties.
The standalone build resolves the QR group exclusively from the supplied directory.
It accepts an absolute path to a Maven repository and the exact version to test.

    ./gradlew --no-configuration-cache -p tests/maven-consumer -PqrRepo=/absolute/path/to/repo -PqrVersion=0.5.5 verifyConsumers

The macOS Verify job passes its freshly published repository and VERSION_NAME.
On Windows, the KMP root, Android release, JVM, View and Compose publications
are sufficient. Leave JITPACK unset when publishing. Use the root wrapper.

The JVM application tests plain and Unicode payloads and parses generated SVG.
Android builds two debug APKs and checks runtime dependency graphs. Each app
declares one direct QR dependency. The Compose host also uses activity-compose.
For visual testing install the APKs under each app's build/outputs/apk/debug.
CI does not launch Android emulators.
