# Arenswap Frontend

## Getting Started

Run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Features

- Arc Testnet swap flow through the server-side Circle proxy
- User-signed token sends
- Multi-send, with one wallet transaction per recipient
- Address book, transaction history, portfolio, and approval tools

Multi-send is not an atomic batch and does not use a batch contract.

## Build And Lint

```bash
npm run lint
npm run build
```

## Vercel Deployment

Configure the Vercel project with this directory as the root:

```text
Root Directory: frontend
Framework Preset: Next.js
Install Command: npm install
Build Command: npm run build
Output Directory: .next
```

Required environment variables:

```text
CIRCLE_KIT_KEY=KIT_KEY:...
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=...
```

`CIRCLE_KIT_KEY` is server-side only. Do not prefix it with `NEXT_PUBLIC_` and do not render or return it to the browser. Wallet actions must stay user-signed through the connected wallet.
