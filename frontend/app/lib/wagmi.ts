'use client'

import { getDefaultConfig } from '@rainbow-me/rainbowkit'
import { http } from 'wagmi'
import { defineChain } from 'viem'
import { hasWalletConnectProjectId, walletConnectProjectId } from '@/app/lib/walletEnv'

export const qmsTestnet = defineChain({
  id: 19480,
  name: 'QMS Testnet',
  nativeCurrency: {
    name: 'QMS',
    symbol: 'QMS',
    decimals: 18,
  },
  rpcUrls: {
    default: { http: ['https://rpc.testnet.qms.finance'] },
  },
  blockExplorers: {
    default: {
      name: 'QMSscan',
      url: 'https://testnet.qmsscan.io',
    },
  },
  testnet: true,
})

type WagmiConfig = ReturnType<typeof getDefaultConfig>

const globalForWagmi = globalThis as typeof globalThis & {
  __arenswapWagmiConfig?: WagmiConfig
}

export const wagmiConfig = globalForWagmi.__arenswapWagmiConfig ?? getDefaultConfig({
  appName: 'Arenswap',
  projectId: hasWalletConnectProjectId ? walletConnectProjectId : 'missing-walletconnect-project-id',
  chains: [qmsTestnet],
  transports: {
    [qmsTestnet.id]: http('https://rpc.testnet.qms.finance'),
  },
  ssr: true,
})

globalForWagmi.__arenswapWagmiConfig = wagmiConfig

// Backwards-compatible alias for older imports.
export const arcTestnet = qmsTestnet
