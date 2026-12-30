set -eu
cargo build --locked --release --target wasm32-unknown-unknown
base64 -w0 target/wasm32-unknown-unknown/release/matto_core.wasm > public/core.b64
npm run build
