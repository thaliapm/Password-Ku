<div align="center">
  <img width="1200" alt="Password Ku Banner" src="docs/banner.jpg" />

  # Password Ku

  **Local-first, zero-knowledge encrypted password vault**

  ![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
  ![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?style=flat-square&logo=typescript&logoColor=white)
  ![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)
  ![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
  ![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)
</div>

---

## Preview

<div align="center">
  <img width="860" alt="Password Ku Live Preview" src="docs/preview.png" />
</div>

## Features

- **Zero-Knowledge Encryption**: Client-side **AES-256-GCM** encryption via Web Crypto API (`crypto.subtle`)
- **Strong Key Derivation**: **Argon2id** (`hash-wasm`) for master password protection
- **Encrypted Backups**: Portable `.pkuvault` export and restore
- **Security Center & Generator**: Built-in password strength meter, breach/reuse checks, and customizable generator
- **Bilingual UI**: English & Indonesian (`EN` / `ID`) with dark/light themes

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
