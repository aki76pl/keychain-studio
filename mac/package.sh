#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
npm run build
mkdir -p release
stage="$(mktemp -d /tmp/keychain-pkg.XXXXXX)"
trap 'rm -rf "$stage"' EXIT
app="$stage/3D Keychain Studio.app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources/Web"
cp mac/Info.plist "$app/Contents/Info.plist"
node scripts/single-file.mjs "$app/Contents/Resources/Web/index.html"
swiftc -O -target arm64-apple-macosx13.0 -module-cache-path "$stage/module-cache" mac/App.swift -o "$app/Contents/MacOS/KeychainStudio"
swift -module-cache-path "$stage/module-cache" mac/Icon.swift "$stage"
python3 - "$stage/Studio.iconset" "$app/Contents/Resources/Studio.icns" <<'PYICON'
import struct
import sys
from pathlib import Path

icons = Path(sys.argv[1])
entries = [
    (b'icp4','icon_16x16.png'), (b'icp5','icon_32x32.png'),
    (b'icp6','icon_32x32@2x.png'), (b'ic07','icon_128x128.png'),
    (b'ic08','icon_256x256.png'), (b'ic09','icon_512x512.png'),
    (b'ic10','icon_512x512@2x.png'),
]
chunks = []
for kind, name in entries:
    image = (icons / name).read_bytes()
    chunks.append(struct.pack('>4sI', kind, len(image) + 8) + image)
body = b''.join(chunks)
Path(sys.argv[2]).write_bytes(struct.pack('>4sI', b'icns', len(body) + 8) + body)
PYICON
if [[ -n "${APP_SIGN_IDENTITY:-}" ]]; then
  codesign --force --sign "$APP_SIGN_IDENTITY" --options runtime --timestamp "$app"
else
  codesign --force --sign - --timestamp=none "$app"
fi
codesign --verify --strict "$app"
pkg_args=(--component "$app" --install-location /Applications --identifier pl.maxiexpo.keychainstudio --version 1.2.2)
if [[ -n "${INSTALLER_SIGN_IDENTITY:-}" ]]; then
  pkg_args+=(--sign "$INSTALLER_SIGN_IDENTITY")
  suffix=AppleSilicon
else
  suffix=AppleSilicon_Unsigned
fi
pkgbuild "${pkg_args[@]}" "release/Keychain_Studio_1.2.2_${suffix}.pkg"
