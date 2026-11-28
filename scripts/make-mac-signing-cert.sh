#!/usr/bin/env bash
# Makes the self-signed certificate that signs the macOS app, once, for good.
#
#   scripts/make-mac-signing-cert.sh <folder outside the repository>
#
# Why: the Keychain item that holds the key of the saved TONE3000 session lets
# in only the app that made it, known by its signature. Signed ad hoc, the app
# is known by the hash of its own code, which every build changes, so each new
# version asked for the login password. Signed with this certificate, it is
# known as app.hx3k.desktop signed by this certificate, the same in every build.
#
# Keep the certificate: a new one is a new signature, and asks for the password
# once more. It is valid for 20 years.
#
# It writes, in that folder:
#   hx3k-signing.p12      the certificate and its private key (keep it safe; never commit it)
#   hx3k-signing.p12.b64  the same, in base64: the repository secret MAC_CERT_P12
#   hx3k-signing.pass     its password: the repository secret MAC_CERT_PASSWORD
#
# On the Mac, double-click the .p12 to sign local builds with it as well
# (Keychain Access then asks to trust it for code signing: "Always Trust").

set -euo pipefail

out="${1:?usage: $0 <folder outside the repository>}"
name="HX3K Code Signing"

mkdir -p "$out"
cd "$out"
if [ -e hx3k-signing.p12 ]; then
  echo "hx3k-signing.p12 is already in $out: a new certificate would change the signature. Remove it first if that is what you want." >&2
  exit 1
fi

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
umask 077

cat > "$tmp/cert.cnf" <<EOF
[req]
distinguished_name = dn
prompt = no
x509_extensions = ext
[dn]
CN = $name
[ext]
basicConstraints = critical, CA:false
keyUsage = critical, digitalSignature
extendedKeyUsage = critical, codeSigning
subjectKeyIdentifier = hash
EOF

openssl req -x509 -newkey rsa:2048 -nodes -days 7300 -sha256 \
  -config "$tmp/cert.cnf" -keyout "$tmp/key.pem" -out "$tmp/cert.pem" 2> /dev/null

openssl rand -base64 24 | tr -d '\n' > hx3k-signing.pass

# SHA-1 and 3DES: the macOS security tool does not read the newer algorithms
# that OpenSSL 3 uses by default.
openssl pkcs12 -export -name "$name" -inkey "$tmp/key.pem" -in "$tmp/cert.pem" \
  -certpbe PBE-SHA1-3DES -keypbe PBE-SHA1-3DES -macalg sha1 \
  -passout file:hx3k-signing.pass -out hx3k-signing.p12

base64 < hx3k-signing.p12 | tr -d '\n' > hx3k-signing.p12.b64

echo "Done, in $out:"
echo "  MAC_CERT_P12      = contents of hx3k-signing.p12.b64"
echo "  MAC_CERT_PASSWORD = contents of hx3k-signing.pass"
echo "Add both under Settings → Secrets and variables → Actions → Repository secrets."
