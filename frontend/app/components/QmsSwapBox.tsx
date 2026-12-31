'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ConnectButton } from '@rainbow-me/rainbowkit'
import { formatUnits, parseUnits } from 'viem'
import {
  useAccount,
  useChainId,
  usePublicClient,
  useReadContract,
  useSwitchChain,
  useWalletClient,
} from 'wagmi'
import { ARENSWAP_ABI, ARENSWAP_ADDRESS, ERC20_ABI, EURC_ADDRESS, USDC_ADDRESS } from '@/app/lib/contracts'
import { explorerAddressUrl, explorerTxUrl, truncateHash } from '@/app/lib/tokens'
import { qmsTestnet } from '@/app/lib/wagmi'
import { useSwapHistory } from '@/app/hooks/useSwapHistory'

export interface SwapSummaryState {
  tokenIn: 'USDC' | 'EURC'
  tokenOut: 'USDC' | 'EURC'
  amountIn: string
  rate: string | null
  estimatedOut: string | null
  minReceived: string | null
  slippagePercent: number
  networkFee: string
  route: string
  status: string
  balanceIn: string | null
  gasMode: string
  gasToken: 'QMS on QMS Testnet'
}

type TokenSymbol = 'USDC' | 'EURC'
type TxPhase = 'idle' | 'approving' | 'swapping' | 'minting' | 'success' | 'error'

const TOKEN_ADDRESS: Record<TokenSymbol, `0x${string}`> = {
  USDC: USDC_ADDRESS,
  EURC: EURC_ADDRESS,
}
const DECIMALS = 6
const MINT_AMOUNT = parseUnits('1000', DECIMALS)

function fmt(raw: bigint | undefined): string {
  if (raw === undefined) return '—'
  const n = Number(formatUnits(raw, DECIMALS))
  return n.toLocaleString(undefined, { maximumFractionDigits: 6 })
}

export default function QmsSwapBox({
  onSummaryChange,
}: {
  onSummaryChange?: (summary: SwapSummaryState) => void
}) {
  const { isConnected, address } = useAccount()
  const chainId = useChainId()
  const { data: walletClient } = useWalletClient()
  const publicClient = usePublicClient()
  const { switchChain, isPending: isSwitching } = useSwitchChain()
  const { addTransaction } = useSwapHistory()

  const [tokenIn, setTokenIn] = useState<TokenSymbol>('USDC')
  const tokenOut: TokenSymbol = tokenIn === 'USDC' ? 'EURC' : 'USDC'
  const [amountIn, setAmountIn] = useState('')
  const [phase, setPhase] = useState<TxPhase>('idle')
  const [statusText, setStatusText] = useState('Enter amount')
  const [txHash, setTxHash] = useState<string | null>(null)
  const [errorText, setErrorText] = useState<string | null>(null)

  const onQms = chainId === qmsTestnet.id

  const { data: swapRate } = useReadContract({
    address: ARENSWAP_ADDRESS,
    abi: ARENSWAP_ABI,
    functionName: 'swapRate',
    chainId: qmsTestnet.id,
  })

  const { data: balanceUsdc, refetch: refetchUsdc } = useReadContract({
    address: USDC_ADDRESS,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    chainId: qmsTestnet.id,
    query: { enabled: Boolean(address) },
  })
  const { data: balanceEurc, refetch: refetchEurc } = useReadContract({
    address: EURC_ADDRESS,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    chainId: qmsTestnet.id,
    query: { enabled: Boolean(address) },
  })

  const balanceIn = tokenIn === 'USDC' ? balanceUsdc : balanceEurc
  const balanceOut = tokenIn === 'USDC' ? balanceEurc : balanceUsdc

  const amountRaw = useMemo(() => {
    if (!/^\d+(\.\d+)?$/.test(amountIn.trim())) return null
    try {
      const parsed = parseUnits(amountIn.trim(), DECIMALS)
      return parsed > BigInt(0) ? parsed : null
    } catch {
      return null
    }
  }, [amountIn])

  // On-chain quote, mirroring ArenSwap.sol integer math exactly.
  const estimatedOutRaw = useMemo(() => {
    if (!amountRaw || !swapRate) return null
    return tokenIn === 'USDC'
      ? (amountRaw * swapRate) / BigInt(1_000_000)
      : (amountRaw * BigInt(1_000_000)) / swapRate
  }, [amountRaw, swapRate, tokenIn])

  const rateText = swapRate
    ? tokenIn === 'USDC'
      ? formatUnits(swapRate, DECIMALS)
      : (1_000_000 / Number(swapRate)).toFixed(6).replace(/0+$/, '').replace(/\.$/, '')
    : null

  const insufficient =
    amountRaw !== null && balanceIn !== undefined && amountRaw > balanceIn

  useEffect(() => {
    onSummaryChange?.({
      tokenIn,
      tokenOut,
      amountIn,
      rate: rateText,
      estimatedOut: estimatedOutRaw !== null ? formatUnits(estimatedOutRaw, DECIMALS) : null,
      minReceived: estimatedOutRaw !== null ? formatUnits(estimatedOutRaw, DECIMALS) : null,
      slippagePercent: 0,
      networkFee: 'Wallet estimate',
      route: 'ArenSwap contract on QMS Testnet',
      status: statusText,
      balanceIn: balanceIn !== undefined ? fmt(balanceIn) : null,
      gasMode: 'User pays gas',
      gasToken: 'QMS on QMS Testnet',
    })
  }, [tokenIn, tokenOut, amountIn, rateText, estimatedOutRaw, statusText, balanceIn, onSummaryChange])

  const refetchBalances = useCallback(() => {
    void refetchUsdc()
    void refetchEurc()
  }, [refetchUsdc, refetchEurc])

  async function handleMint(token: TokenSymbol) {
    if (!walletClient || !publicClient || !address) return
    setPhase('minting')
    setErrorText(null)
    setTxHash(null)
    setStatusText(`Minting 1,000 test ${token}…`)
    try {
      const hash = await walletClient.writeContract({
        address: TOKEN_ADDRESS[token],
        abi: ERC20_ABI,
        functionName: 'mint',
        args: [address, MINT_AMOUNT],
        chain: qmsTestnet,
      })
      setTxHash(hash)
      const receipt = await publicClient.waitForTransactionReceipt({ hash })
      if (receipt.status !== 'success') throw new Error('Mint transaction reverted')
      setPhase('success')
      setStatusText(`Minted 1,000 test ${token}`)
      refetchBalances()
    } catch (err) {
      setPhase('error')
      const msg = err instanceof Error ? err.message : 'Mint failed'
      setErrorText(msg.includes('rejected') ? 'Transaction rejected in wallet' : msg)
      setStatusText('Mint failed')
    }
  }

  async function handleSwap() {
    if (!walletClient || !publicClient || !address || !amountRaw) return
    setErrorText(null)
    setTxHash(null)
    let approveHash: string | null = null
    try {
      // Exact-amount approval only, skipped when allowance already covers it.
      const allowance = await publicClient.readContract({
        address: TOKEN_ADDRESS[tokenIn],
        abi: ERC20_ABI,
        functionName: 'allowance',
        args: [address, ARENSWAP_ADDRESS],
      })
      if (allowance < amountRaw) {
        setPhase('approving')
        setStatusText(`Approving ${amountIn} ${tokenIn}…`)
        approveHash = await walletClient.writeContract({
          address: TOKEN_ADDRESS[tokenIn],
          abi: ERC20_ABI,
          functionName: 'approve',
          args: [ARENSWAP_ADDRESS, amountRaw],
          chain: qmsTestnet,
        })
        const approveReceipt = await publicClient.waitForTransactionReceipt({
          hash: approveHash as `0x${string}`,
        })
        if (approveReceipt.status !== 'success') throw new Error('Approval reverted')
      }

      setPhase('swapping')
      setStatusText(`Swapping ${amountIn} ${tokenIn} → ${tokenOut}…`)
      const hash = await walletClient.writeContract({
        address: ARENSWAP_ADDRESS,
        abi: ARENSWAP_ABI,
        functionName: tokenIn === 'USDC' ? 'swapUSDCToEURC' : 'swapEURCToUSDC',
        args: [amountRaw],
        chain: qmsTestnet,
      })
      setTxHash(hash)
      const receipt = await publicClient.waitForTransactionReceipt({ hash })
      if (receipt.status !== 'success') throw new Error('Swap transaction reverted')

      setPhase('success')
      setStatusText(
        `Swapped ${amountIn} ${tokenIn} → ${estimatedOutRaw !== null ? formatUnits(estimatedOutRaw, DECIMALS) : ''} ${tokenOut}`,
      )
      addTransaction({
        timestamp: Date.now(),
        chainId: qmsTestnet.id,
        type: 'swap',
        status: 'success',
        walletAddress: address,
        tokenIn,
        tokenOut,
        amountIn,
        amountOut: estimatedOutRaw !== null ? formatUnits(estimatedOutRaw, DECIMALS) : null,
        approveTxHash: approveHash,
        swapTxHash: hash,
        txHash: hash,
      })
      refetchBalances()
    } catch (err) {
      setPhase('error')
      const msg = err instanceof Error ? err.message : 'Swap failed'
      const rejected = msg.toLowerCase().includes('rejected')
      setErrorText(rejected ? 'Transaction rejected in wallet' : msg)
      setStatusText(rejected ? 'Rejected' : 'Swap failed')
      addTransaction({
        timestamp: Date.now(),
        chainId: qmsTestnet.id,
        type: 'swap',
        status: rejected ? 'rejected' : 'failed',
        walletAddress: address,
        tokenIn,
        tokenOut,
        amountIn,
        amountOut: null,
        approveTxHash: approveHash,
        swapTxHash: txHash,
        txHash,
        errorMessage: msg,
      })
    }
  }

  const busy = phase === 'approving' || phase === 'swapping' || phase === 'minting'

  return (
    <div className="rounded-3xl border border-white/[0.09] bg-[#10131b]/72 p-5 shadow-xl shadow-black/20 backdrop-blur-xl">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-semibold text-white">Swap on QMS Testnet</h2>
        <span className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
          Chain {qmsTestnet.id}
        </span>
      </div>

      <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
        <div className="mb-2 flex items-center justify-between text-xs text-white/50">
          <span>From</span>
          <span>
            Balance: {isConnected ? `${fmt(balanceIn)} ${tokenIn}` : '—'}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <input
            value={amountIn}
            onChange={(e) => setAmountIn(e.target.value)}
            inputMode="decimal"
            placeholder="0.0"
            className="w-full min-w-0 bg-transparent text-2xl font-semibold text-white outline-none placeholder:text-white/25"
            aria-label={`Amount in ${tokenIn}`}
          />
          <span className="shrink-0 rounded-xl bg-white/[0.07] px-3 py-2 text-sm font-semibold text-white">
            {tokenIn}
          </span>
        </div>
      </div>

      <div className="my-2 flex justify-center">
        <button
          type="button"
          onClick={() => setTokenIn(tokenOut)}
          className="rounded-full border border-white/[0.1] bg-white/[0.05] px-3 py-1.5 text-xs font-semibold text-white/70 transition-colors hover:bg-white/[0.1] hover:text-white"
          aria-label="Switch swap direction"
        >
          ⇅ Switch
        </button>
      </div>

      <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
        <div className="mb-2 flex items-center justify-between text-xs text-white/50">
          <span>To (estimated)</span>
          <span>
            Balance: {isConnected ? `${fmt(balanceOut)} ${tokenOut}` : '—'}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="w-full min-w-0 truncate text-2xl font-semibold text-white">
            {estimatedOutRaw !== null ? fmt(estimatedOutRaw) : '0.0'}
          </span>
          <span className="shrink-0 rounded-xl bg-white/[0.07] px-3 py-2 text-sm font-semibold text-white">
            {tokenOut}
          </span>
        </div>
      </div>

      <div className="mt-4 space-y-1.5 text-xs text-white/55">
        <div className="flex justify-between">
          <span>Rate (on-chain)</span>
          <span className="font-semibold text-white/75">
            {rateText ? `1 ${tokenIn} = ${rateText} ${tokenOut}` : 'Loading…'}
          </span>
        </div>
        <div className="flex justify-between">
          <span>Route</span>
          <a
            href={explorerAddressUrl(ARENSWAP_ADDRESS)}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-blue-300/80 underline-offset-2 hover:underline"
          >
            ArenSwap {truncateHash(ARENSWAP_ADDRESS)}
          </a>
        </div>
        <div className="flex justify-between">
          <span>Gas</span>
          <span className="font-semibold text-white/75">QMS on QMS Testnet</span>
        </div>
        <div className="flex justify-between">
          <span>Status</span>
          <span className="font-semibold text-white/75">{statusText}</span>
        </div>
      </div>

      {insufficient && (
        <p className="mt-3 rounded-xl border border-amber-400/25 bg-amber-500/[0.1] px-3 py-2 text-xs text-amber-200">
          Insufficient {tokenIn} balance. Mint test tokens below first.
        </p>
      )}
      {errorText && (
        <p className="mt-3 break-words rounded-xl border border-red-400/25 bg-red-500/[0.1] px-3 py-2 text-xs text-red-200">
          {errorText}
        </p>
      )}
      {txHash && (
        <a
          href={explorerTxUrl(txHash)}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 block text-center text-xs font-semibold text-blue-300/80 underline-offset-2 hover:underline"
        >
          View {truncateHash(txHash)} on QMSscan
        </a>
      )}

      <div className="mt-4">
        {!isConnected ? (
          <ConnectButton.Custom>
            {({ openConnectModal }) => (
              <button
                type="button"
                onClick={openConnectModal}
                className="w-full rounded-2xl bg-gradient-to-r from-blue-500 to-indigo-600 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-500/20 transition-colors hover:from-blue-400 hover:to-indigo-500"
              >
                Connect Wallet
              </button>
            )}
          </ConnectButton.Custom>
        ) : !onQms ? (
          <button
            type="button"
            disabled={isSwitching}
            onClick={() => switchChain({ chainId: qmsTestnet.id })}
            className="w-full rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 py-3.5 text-sm font-semibold text-white shadow-lg shadow-amber-500/20 transition-colors hover:from-amber-400 hover:to-orange-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSwitching ? 'Switching…' : 'Switch to QMS Testnet'}
          </button>
        ) : (
          <button
            type="button"
            disabled={busy || !amountRaw || insufficient || !swapRate}
            onClick={handleSwap}
            className="w-full rounded-2xl bg-gradient-to-r from-blue-500 to-indigo-600 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-500/20 transition-colors hover:from-blue-400 hover:to-indigo-500 disabled:cursor-not-allowed disabled:from-white/[0.07] disabled:to-white/[0.07] disabled:text-white/45 disabled:shadow-none"
          >
            {phase === 'approving'
              ? 'Approving…'
              : phase === 'swapping'
                ? 'Swapping…'
                : `Swap ${tokenIn} → ${tokenOut}`}
          </button>
        )}
      </div>

      {isConnected && onQms && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {(['USDC', 'EURC'] as TokenSymbol[]).map((token) => (
            <button
              key={token}
              type="button"
              disabled={busy}
              onClick={() => handleMint(token)}
              className="rounded-xl border border-white/[0.1] bg-white/[0.04] py-2.5 text-xs font-semibold text-white/70 transition-colors hover:bg-white/[0.08] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              Mint 1,000 test {token}
            </button>
          ))}
        </div>
      )}

      <p className="mt-3 text-center text-[11px] leading-relaxed text-white/40">
        Test tokens only, no real funds. Need gas? Get test QMS from the{' '}
        <a
          href="https://faucet.testnet.qms.finance/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-300/70 underline-offset-2 hover:underline"
        >
          QMS faucet
        </a>
        . USDC {truncateHash(USDC_ADDRESS)} · EURC {truncateHash(EURC_ADDRESS)}
      </p>
    </div>
  )
}
