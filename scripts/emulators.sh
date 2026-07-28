#!/bin/sh
# Starts the Firebase emulator suite for local testing.
#
# firebase-tools 15 needs JDK 21+. An inherited JAVA_HOME is checked rather than
# trusted — this machine exports openjdk@17, which the emulators reject — and a
# newer JDK is substituted only for this process if one is installed.
#
# State is imported from and exported to .emulator-data, so seeded accounts
# survive a restart.
set -e

REQUIRED=21

# Major version of the JDK at $1, or nothing if there isn't a usable one.
java_major() {
  [ -x "$1/bin/java" ] || return 0
  "$1/bin/java" -version 2>&1 |
    head -1 |
    sed -n 's/[^0-9]*\([0-9][0-9]*\).*/\1/p'
}

usable() {
  [ -n "$1" ] && [ "$1" -ge "$REQUIRED" ] 2>/dev/null
}

current=""
[ -n "$JAVA_HOME" ] && current=$(java_major "$JAVA_HOME")

if ! usable "$current"; then
  for candidate in openjdk@21 openjdk; do
    prefix=$(brew --prefix "$candidate" 2>/dev/null) || continue
    version=$(java_major "$prefix")
    if usable "$version"; then
      JAVA_HOME="$prefix"
      export JAVA_HOME
      PATH="$JAVA_HOME/bin:$PATH"
      export PATH
      echo "Using JDK $version at $JAVA_HOME"
      break
    fi
  done
fi

exec npx firebase emulators:start \
  --only auth,firestore \
  --import=.emulator-data \
  --export-on-exit=.emulator-data
