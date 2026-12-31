# Arenswap on QMS Testnet

Arenswap deployed and verified on QMS Testnet on 31 December 2026, as shipping
evidence for the QMS Builder Program Cohort II application.

## Network

- Chain: QMS Testnet, chain ID 19480
- RPC: https://rpc.testnet.qms.finance
- Explorer: https://testnet.qmsscan.io
- Native gas token: QMS (testnet, no monetary value)

## Contracts

| Contract | Address |
| --- | --- |
| ArenSwap | `0x93e0d95601fBF7954Ed8f76E411C65443a759FdD` |
| Test USDC (6 decimals, open mint) | `0xb0e1dc5754D17B3afA3e264D4Ad092d99d5DF103` |
| Test EURC (6 decimals, open mint) | `0x444681f554c086557c8E18adDB273dD948e59d8a` |

Explorer links:

- ArenSwap: https://testnet.qmsscan.io/address/0x93e0d95601fBF7954Ed8f76E411C65443a759FdD
- Test USDC: https://testnet.qmsscan.io/address/0xb0e1dc5754D17B3afA3e264D4Ad092d99d5DF103
- Test EURC: https://testnet.qmsscan.io/address/0x444681f554c086557c8E18adDB273dD948e59d8a

Swap rate is set to 920000, meaning 1 USDC swaps for 0.92 EURC.
Liquidity deposited: 100,000 test USDC and 100,000 test EURC.

## Transactions

| Step | Tx hash |
| --- | --- |
| Deploy test USDC | `0xd5c68e1cae8d5f7177b138b41db0609d44249a2e4fc4cfb08cb491545fac7860` |
| Deploy test EURC | `0xe2f989c51464876e645552fd7f08968121bb427dafaa838203591aa68474119e` |
| Deploy ArenSwap | `0x9865886d71ce4652ee6087d78a06f11b33c3cb1369345b3736d1c30f7b6b2477` |
| Set swap rate | `0xb73dd187a6973370d777243df39796583af8bdad7e090a637be2265b87f83536` |
| Deposit USDC liquidity | `0x3759f9d2a4e45a4c28e894295a5c1948edc7b9f1b60d05c4d95293007e8d377e` |
| Deposit EURC liquidity | `0xce6581f606f6748cebcb5f19b4181e896e0c1f858d2079623beed7cdcfe4639a` |
| Test swap 10 USDC to 9.2 EURC | `0x80d2ea0bdfa3f9c6a4e478cd1515957209945cae0eb7b979829a770f9fcfc239` |

Test swap explorer link:
https://testnet.qmsscan.io/tx/0x80d2ea0bdfa3f9c6a4e478cd1515957209945cae0eb7b979829a770f9fcfc239

## Verification

- RPC chain ID confirmed 19480 before any broadcast.
- Every transaction receipt returned status 1.
- Test swap verified by balance change: USDC 900,000 to 899,990 and
  EURC 900,000 to 900,009.2 for the deployer wallet.
- Reserves after the test swap: 100,010 USDC and 99,990.8 EURC.
- Frontend production build (`npm run build` in `frontend/`) passes.

## Run the frontend

```bash
cd frontend
npm install
npm run dev
```

Connect a wallet on QMS Testnet (chain ID 19480, RPC
https://rpc.testnet.qms.finance). Get test QMS for gas from the QMS faucet,
then mint test USDC/EURC from the token contracts above (open mint) before
swapping.

## Notes

- Work is on the local `qms-testnet` branch. Nothing was pushed to GitHub or
  deployed to Vercel.
- The swap box UI (`frontend/app/components/QmsSwapBox.tsx`) talks directly
  to the ArenSwap contract on QMS Testnet: quote from the on-chain
  `swapRate`, exact-amount approval, `swapUSDCToEURC` / `swapEURCToUSDC`,
  test-token mint buttons (open mint, 1,000 per click), tx status with
  QMSscan links, and a switch-network prompt when the wallet is not on
  chain 19480.
- Redeploy script: `contracts/script/deploy_qms.py`, deployment record:
  `contracts/qms-deployment.json`.

## Use the UI

1. Run the frontend (commands above) and open it in a browser with a wallet.
2. Connect the wallet, then switch/add QMS Testnet when prompted
   (chain ID 19480, RPC https://rpc.testnet.qms.finance,
   explorer https://testnet.qmsscan.io, symbol QMS).
3. Get test QMS for gas from https://faucet.testnet.qms.finance/.
4. Click "Mint 1,000 test USDC" and/or "Mint 1,000 test EURC" in the swap
   box (open mint on the test token contracts).
5. Enter an amount, check the on-chain rate and estimated output, then
   Swap. The wallet asks for an exact-amount approval first when needed,
   then the swap transaction. Status and the QMSscan link appear in the
   swap box, and the swap is recorded in the History tab.
