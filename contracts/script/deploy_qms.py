"""Deploy Arenswap + test USDC/EURC to QMS Testnet (chain 19480).

Signing uses Arry's burner keystore programmatically; no secret is printed.
Run with the airdrop-burner venv python (web3 + eth_account).
"""
import json
import os

from eth_account import Account
from web3 import Web3

RPC = "https://rpc.testnet.qms.finance"
CHAIN_ID = 19480
KEYSTORE = "/home/hatch/workspace/airdrop-burner/keystore.json"
PASS_FILE = "/home/hatch/workspace/airdrop-burner/.keystore-pass"
OUT_DIR = os.path.join(os.path.dirname(__file__), "..", "out")

w3 = Web3(Web3.HTTPProvider(RPC, request_kwargs={"headers": {"User-Agent": "Mozilla/5.0"}}))
assert w3.eth.chain_id == CHAIN_ID, f"chain id mismatch: {w3.eth.chain_id}"

ks = json.load(open(KEYSTORE))
pw = open(PASS_FILE).read()
acct = Account.from_key(Account.decrypt(ks, pw))
addr = acct.address
print("deployer", addr)
print("balance QMS", w3.eth.get_balance(addr) / 1e18)
assert w3.eth.get_balance(addr) > 0, "no QMS gas on burner"

nonce = w3.eth.get_transaction_count(addr)


def send(tx):
    global nonce
    tx["nonce"] = nonce
    tx["chainId"] = CHAIN_ID
    tx.pop("maxFeePerGas", None)
    tx.pop("maxPriorityFeePerGas", None)
    tx["gasPrice"] = w3.eth.gas_price
    tx["gas"] = int(w3.eth.estimate_gas(tx) * 1.3)
    signed = acct.sign_transaction(tx)
    h = w3.eth.send_raw_transaction(signed.raw_transaction)
    rc = w3.eth.wait_for_transaction_receipt(h, timeout=300)
    nonce += 1
    print("tx", h.hex(), "status", rc.status, "block", rc.blockNumber)
    assert rc.status == 1, f"tx failed: {h.hex()}"
    return h.hex(), rc


def artifact(name):
    with open(os.path.join(OUT_DIR, f"{name}.sol", f"{name}.json")) as f:
        a = json.load(f)
    return a["abi"], a["bytecode"]["object"]


def deploy(name, args):
    abi, bytecode = artifact(name)
    contract = w3.eth.contract(abi=abi, bytecode=bytecode)
    tx = contract.constructor(*args).build_transaction({"from": addr})
    h, rc = send(tx)
    print(name, "deployed at", rc.contractAddress)
    return rc.contractAddress, abi, h


E6 = 10**6
usdc_addr, erc20_abi, usdc_tx = deploy(
    "MockStablecoin", ["USD Coin (QMS Testnet)", "USDC", 1_000_000 * E6]
)
eurc_addr, _, eurc_tx = deploy(
    "MockStablecoin", ["Euro Coin (QMS Testnet)", "EURC", 1_000_000 * E6]
)
swap_addr, swap_abi, swap_tx = deploy("ArenSwap", [usdc_addr, eurc_addr])

usdc = w3.eth.contract(address=usdc_addr, abi=erc20_abi)
eurc = w3.eth.contract(address=eurc_addr, abi=erc20_abi)
swap = w3.eth.contract(address=swap_addr, abi=swap_abi)

# 0.92 EURC per USDC
h, _ = send(swap.functions.setSwapRate(920000).build_transaction({"from": addr}))
rate_tx = h

liq = 100_000 * E6
h, _ = send(usdc.functions.approve(swap_addr, liq).build_transaction({"from": addr}))
h, _ = send(swap.functions.depositUSDC(liq).build_transaction({"from": addr}))
dep_usdc_tx = h
h, _ = send(eurc.functions.approve(swap_addr, liq).build_transaction({"from": addr}))
h, _ = send(swap.functions.depositEURC(liq).build_transaction({"from": addr}))
dep_eurc_tx = h

# Test swap: 10 USDC -> 9.2 EURC
before_usdc = usdc.functions.balanceOf(addr).call()
before_eurc = eurc.functions.balanceOf(addr).call()
amt = 10 * E6
h, _ = send(usdc.functions.approve(swap_addr, amt).build_transaction({"from": addr}))
h, rc = send(swap.functions.swapUSDCToEURC(amt).build_transaction({"from": addr}))
test_swap_tx = h
after_usdc = usdc.functions.balanceOf(addr).call()
after_eurc = eurc.functions.balanceOf(addr).call()
print("swap test: USDC", before_usdc / E6, "->", after_usdc / E6)
print("swap test: EURC", before_eurc / E6, "->", after_eurc / E6)
assert before_usdc - after_usdc == amt
assert after_eurc - before_eurc == 9_200_000

result = {
    "chainId": CHAIN_ID,
    "deployer": addr,
    "usdc": usdc_addr,
    "eurc": eurc_addr,
    "arenSwap": swap_addr,
    "swapRate": 920000,
    "liquidityEachSide": liq // E6,
    "tx": {
        "deployUsdc": usdc_tx,
        "deployEurc": eurc_tx,
        "deployArenSwap": swap_tx,
        "setSwapRate": rate_tx,
        "depositUsdc": dep_usdc_tx,
        "depositEurc": dep_eurc_tx,
        "testSwap": test_swap_tx,
    },
    "testSwap": {"usdcIn": 10, "eurcOut": 9.2},
    "reserves": {
        "usdc": usdc.functions.balanceOf(swap_addr).call() / E6,
        "eurc": eurc.functions.balanceOf(swap_addr).call() / E6,
    },
}
out_path = os.path.join(os.path.dirname(__file__), "..", "qms-deployment.json")
with open(out_path, "w") as f:
    json.dump(result, f, indent=2)
print(json.dumps(result, indent=2))
