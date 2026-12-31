// Contract addresses — QMS Testnet
export const ARENSWAP_ADDRESS: `0x${string}` = '0x93e0d95601fBF7954Ed8f76E411C65443a759FdD'
export const USDC_ADDRESS:     `0x${string}` = '0xb0e1dc5754D17B3afA3e264D4Ad092d99d5DF103'
export const EURC_ADDRESS:     `0x${string}` = '0x444681f554c086557c8E18adDB273dD948e59d8a'

// ArenSwap ABI — minimal fragments needed by the frontend
export const ARENSWAP_ABI = [
  {
    name: 'swapUSDCToEURC',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs:  [{ name: 'usdcAmount', type: 'uint256' }],
    outputs: [],
  },
  {
    name: 'swapEURCToUSDC',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs:  [{ name: 'eurcAmount', type: 'uint256' }],
    outputs: [],
  },
  {
    name: 'swapRate',
    type: 'function',
    stateMutability: 'view',
    inputs:  [],
    outputs: [{ name: '', type: 'uint256' }],
  },
] as const

// ERC-20 ABI — minimal fragments needed by the frontend
export const ERC20_ABI = [
  {
    name: 'approve',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs:  [
      { name: 'spender', type: 'address' },
      { name: 'amount',  type: 'uint256' },
    ],
    outputs: [{ name: '', type: 'bool' }],
  },
  {
    name: 'balanceOf',
    type: 'function',
    stateMutability: 'view',
    inputs:  [{ name: 'account', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    name: 'mint',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'to', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [],
  },
  {
    name: 'allowance',
    type: 'function',
    stateMutability: 'view',
    inputs:  [
      { name: 'owner',   type: 'address' },
      { name: 'spender', type: 'address' },
    ],
    outputs: [{ name: '', type: 'uint256' }],
  },
] as const
