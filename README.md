<div align="center">
  <img width="1200" alt="Password Ku Banner" src="docs/banner.jpg" />
</div>

# Password Ku

Local-first, zero-knowledge encrypted password vault built with **AES-256-GCM** and **Argon2id**.

- **Repository**: [github.com/thaliapm/Password-Ku](https://github.com/thaliapm/Password-Ku)
- **Security**: Client-side Web Crypto API (`crypto.subtle`) + `hash-wasm` Argon2id key derivation
- **Storage**: Local browser storage & encrypted `.pkuvault` backup/restore

## Run Locally

**Prerequisites:** Node.js (v20.19+ or v22.12+ recommended)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the development server:
   ```bash
   npm run dev
   ```
3. Or build and preview the production app on `http://localhost:3000`:
   ```bash
   npm run build
   npm run preview -- --port 3000 --host localhost
   ```
   On Windows, you can also double-click `start.bat` (or run `start.bat 3000`).

> **Note:** Web Crypto API (`crypto.subtle`) requires a [Secure Context](https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts) (`https://` or `http://localhost`).
