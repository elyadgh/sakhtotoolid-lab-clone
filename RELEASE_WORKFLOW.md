# Windows Desktop Release Workflow (Manual Setup)

Because this GitHub MCP token is blocked (`403 Forbidden`) from writing files under `.github/workflows/`, add `.github/workflows/release-desktop.yml` directly in the GitHub web UI or via local Git:

```yaml
name: Build Desktop App (Windows)

on:
  workflow_dispatch:
  push:
    tags:
      - 'v*'

permissions:
  contents: write

jobs:
  build-windows:
    runs-on: windows-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'

      - name: Set up Rust
        uses: dtolnay/rust-toolchain@stable

      - name: Run sim-core unit tests
        run: cargo test --manifest-path crates/sim-core/Cargo.toml

      - name: Install npm dependencies
        run: npm install

      - name: Generate Tauri app icons
        run: npx tauri icon docs/wp-content/uploads/2026/10/new_favicon-150x150.png

      - name: Build Tauri v2 Windows installers (.exe / .msi)
        run: npm run build

      - name: Upload Windows installers as workflow artifacts
        uses: actions/upload-artifact@v4
        with:
          name: SakhtoToolid-Lab-Windows-Installers
          path: |
            src-tauri/target/release/bundle/nsis/*.exe
            src-tauri/target/release/bundle/msi/*.msi
          if-no-files-found: error

      - name: Publish GitHub Release on tag push
        if: startsWith(github.ref, 'refs/tags/v')
        uses: softprops/action-gh-release@v2
        with:
          files: |
            src-tauri/target/release/bundle/nsis/*.exe
            src-tauri/target/release/bundle/msi/*.msi
          generate_release_notes: true
```
