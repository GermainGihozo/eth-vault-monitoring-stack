import { useState, useEffect } from 'react'
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt, useChainId, useBlockNumber } from 'wagmi'
import { parseEther, formatEther } from 'viem'
import { VAULT_ABI, getVaultAddress } from '../contracts/VaultABI'

const VaultDashboard = () => {
  const { address } = useAccount()
  const chainId = useChainId()
  const [depositAmount, setDepositAmount] = useState('')
  const [withdrawAmount, setWithdrawAmount] = useState('')
  const [statusMsg, setStatusMsg] = useState(null)

  const vaultAddress = getVaultAddress(chainId)

  // Track block number to trigger re-reads on every new block
  const { data: currentBlock } = useBlockNumber({ watch: true })

  // ── Contract reads — re-fetch on every new block ──────────────────────────
  const { data: userBalance, refetch: refetchBalance } = useReadContract({
    address: vaultAddress,
    abi: VAULT_ABI,
    functionName: 'getBalance',
    args: [address],
    query: { enabled: !!address && !!vaultAddress },
  })

  const { data: userDeposit, refetch: refetchDeposit } = useReadContract({
    address: vaultAddress,
    abi: VAULT_ABI,
    functionName: 'deposits',
    args: [address],
    query: { enabled: !!address && !!vaultAddress },
  })

  const { data: pendingReward, refetch: refetchReward } = useReadContract({
    address: vaultAddress,
    abi: VAULT_ABI,
    functionName: 'calculateReward',
    args: [address],
    query: { enabled: !!address && !!vaultAddress },
  })

  const { data: totalEthLocked, refetch: refetchTotal } = useReadContract({
    address: vaultAddress,
    abi: VAULT_ABI,
    functionName: 'totalEthLocked',
    query: { enabled: !!vaultAddress },
  })

  const { data: rewardMultiplier } = useReadContract({
    address: vaultAddress,
    abi: VAULT_ABI,
    functionName: 'rewardMultiplier',
    query: { enabled: !!vaultAddress },
  })

  const { data: contractVersion } = useReadContract({
    address: vaultAddress,
    abi: VAULT_ABI,
    functionName: 'version',
    query: { enabled: !!vaultAddress },
  })

  // Re-fetch all user data whenever a new block arrives
  useEffect(() => {
    if (currentBlock && address) {
      refetchBalance()
      refetchDeposit()
      refetchReward()
      refetchTotal()
    }
  }, [currentBlock, address])

  // ── Write hooks ────────────────────────────────────────────────────────────
  const {
    writeContract: deposit,
    data: depositHash,
    isPending: isDepositPending,
    error: depositError,
    reset: resetDeposit,
  } = useWriteContract()

  const {
    writeContract: withdraw,
    data: withdrawHash,
    isPending: isWithdrawPending,
    error: withdrawError,
    reset: resetWithdraw,
  } = useWriteContract()

  // ── Transaction receipts ───────────────────────────────────────────────────
  const { isLoading: isDepositConfirming, isSuccess: isDepositConfirmed } =
    useWaitForTransactionReceipt({ hash: depositHash })

  const { isLoading: isWithdrawConfirming, isSuccess: isWithdrawConfirmed } =
    useWaitForTransactionReceipt({ hash: withdrawHash })

  // Force-refetch and show success message after confirmation
  useEffect(() => {
    if (isDepositConfirmed) {
      refetchBalance()
      refetchDeposit()
      refetchReward()
      refetchTotal()
      setDepositAmount('')
      setStatusMsg({ type: 'success', text: '✅ Deposit confirmed! Balance updated.' })
      setTimeout(() => setStatusMsg(null), 5000)
    }
  }, [isDepositConfirmed])

  useEffect(() => {
    if (isWithdrawConfirmed) {
      refetchBalance()
      refetchDeposit()
      refetchReward()
      refetchTotal()
      setWithdrawAmount('')
      setStatusMsg({ type: 'success', text: '✅ Withdrawal confirmed! Balance updated.' })
      setTimeout(() => setStatusMsg(null), 5000)
    }
  }, [isWithdrawConfirmed])

  // Show errors
  useEffect(() => {
    if (depositError) {
      setStatusMsg({ type: 'error', text: `❌ Deposit failed: ${depositError.shortMessage || depositError.message}` })
      resetDeposit()
    }
  }, [depositError])

  useEffect(() => {
    if (withdrawError) {
      setStatusMsg({ type: 'error', text: `❌ Withdrawal failed: ${withdrawError.shortMessage || withdrawError.message}` })
      resetWithdraw()
    }
  }, [withdrawError])

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleDeposit = () => {
    if (!depositAmount || parseFloat(depositAmount) <= 0) return
    setStatusMsg({ type: 'pending', text: '⏳ Deposit pending...' })
    deposit({
      address: vaultAddress,
      abi: VAULT_ABI,
      functionName: 'deposit',
      value: parseEther(depositAmount),
    })
  }

  const handleWithdraw = () => {
    if (!withdrawAmount) return
    setStatusMsg({ type: 'pending', text: '⏳ Withdrawal pending...' })
    const amount = withdrawAmount === 'all' ? 0n : parseEther(withdrawAmount)
    withdraw({
      address: vaultAddress,
      abi: VAULT_ABI,
      functionName: 'withdraw',
      args: [amount],
    })
  }

  // ── Helpers ────────────────────────────────────────────────────────────────
  const fmt = (wei, decimals = 4) =>
    wei !== undefined && wei !== null
      ? parseFloat(formatEther(wei)).toFixed(decimals)
      : '0.' + '0'.repeat(decimals)

  const getNetworkName = (id) => {
    if (id === 11155111) return 'Sepolia Testnet'
    if (id === 31337)    return 'Hardhat Local'
    return `Unsupported Network (${id})`
  }

  const isSupportedNetwork  = chainId === 11155111 || chainId === 31337
  const isContractDeployed  = !!vaultAddress
  const isBusy = isDepositPending || isDepositConfirming || isWithdrawPending || isWithdrawConfirming

  // ── Guards ─────────────────────────────────────────────────────────────────
  if (!isSupportedNetwork) {
    return (
      <div className="dashboard">
        <div className="card">
          <h3>🚫 Unsupported Network</h3>
          <p>Switch to <strong>Sepolia Testnet</strong> or <strong>Hardhat Local</strong> in MetaMask.</p>
        </div>
      </div>
    )
  }

  if (!isContractDeployed) {
    return (
      <div className="dashboard">
        <div className="card">
          <h3>⚠️ Contract Not Deployed</h3>
          <p>No vault contract found on {getNetworkName(chainId)}.</p>
        </div>
      </div>
    )
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="dashboard">

      {/* Network Info */}
      <div className="card">
        <h3>🌐 Network</h3>
        <div className="stats-grid">
          <div className="stat-item">
            <div className="stat-value">{getNetworkName(chainId)}</div>
            <div className="stat-label">Network</div>
          </div>
          <div className="stat-item">
            <div className="stat-value" style={{ fontSize: '0.75rem', wordBreak: 'break-all' }}>
              {vaultAddress}
            </div>
            <div className="stat-label">Contract Address</div>
          </div>
          <div className="stat-item">
            <div className="stat-value">#{currentBlock?.toString() ?? '...'}</div>
            <div className="stat-label">Current Block</div>
          </div>
        </div>
      </div>

      {/* Balance */}
      <div className="card">
        <h3>💰 Your Balance</h3>
        <div className="balance-display">
          {fmt(userBalance)} ETH
        </div>
        <div className="reward-display">
          Pending Rewards: {fmt(pendingReward, 6)} ETH
        </div>
        <div className="stats-grid" style={{ marginTop: '1rem' }}>
          <div className="stat-item">
            <div className="stat-value">{fmt(userDeposit?.[0])}</div>
            <div className="stat-label">Principal (ETH)</div>
          </div>
          <div className="stat-item">
            <div className="stat-value">
              {userDeposit?.[1] && Number(userDeposit[1]) > 0
                ? new Date(Number(userDeposit[1]) * 1000).toLocaleDateString()
                : 'No deposit'}
            </div>
            <div className="stat-label">Deposit Date</div>
          </div>
        </div>
      </div>

      {/* Deposit */}
      <div className="card">
        <h3>📥 Deposit ETH</h3>
        <div className="deposit-form">
          <div className="input-group">
            <label htmlFor="depositAmount">Amount (ETH)</label>
            <input
              id="depositAmount"
              type="number"
              step="0.001"
              min="0"
              placeholder="0.0"
              value={depositAmount}
              onChange={(e) => setDepositAmount(e.target.value)}
              disabled={isBusy}
            />
          </div>
          <button
            className="btn btn-primary"
            onClick={handleDeposit}
            disabled={!depositAmount || parseFloat(depositAmount) <= 0 || isBusy}
          >
            {isDepositPending || isDepositConfirming ? '⏳ Processing...' : 'Deposit ETH'}
          </button>
        </div>
      </div>

      {/* Withdraw */}
      <div className="card">
        <h3>📤 Withdraw ETH</h3>
        <div className="deposit-form">
          <div className="input-group">
            <label htmlFor="withdrawAmount">Amount (ETH)</label>
            <input
              id="withdrawAmount"
              type="text"
              placeholder="0.0"
              value={withdrawAmount}
              onChange={(e) => setWithdrawAmount(e.target.value)}
              disabled={isBusy}
            />
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              className="btn btn-secondary"
              onClick={handleWithdraw}
              disabled={!withdrawAmount || isBusy}
            >
              {isWithdrawPending || isWithdrawConfirming ? '⏳ Processing...' : 'Withdraw'}
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => setWithdrawAmount('all')}
              disabled={isBusy}
            >
              Withdraw All
            </button>
          </div>
        </div>
      </div>

      {/* Vault Stats */}
      <div className="card">
        <h3>📊 Vault Statistics</h3>
        <div className="stats-grid">
          <div className="stat-item">
            <div className="stat-value">{fmt(totalEthLocked, 2)}</div>
            <div className="stat-label">Total ETH Locked</div>
          </div>
          <div className="stat-item">
            <div className="stat-value">
              {rewardMultiplier !== undefined
                ? `${(Number(rewardMultiplier) / 100).toFixed(2)}%`
                : '...'}
            </div>
            <div className="stat-label">APY</div>
          </div>
          <div className="stat-item">
            <div className="stat-value">{contractVersion ?? '...'}</div>
            <div className="stat-label">Contract Version</div>
          </div>
          <div className="stat-item">
            <div className="stat-value">UUPS</div>
            <div className="stat-label">Proxy Type</div>
          </div>
        </div>
      </div>

      {/* Transaction Status */}
      {statusMsg && (
        <div className="card">
          <div
            className={`transaction-status status-${statusMsg.type}`}
            style={{
              padding: '1rem',
              borderRadius: '8px',
              background: statusMsg.type === 'success' ? 'rgba(0,200,100,0.15)'
                        : statusMsg.type === 'error'   ? 'rgba(255,50,50,0.15)'
                        : 'rgba(255,200,0,0.15)',
              color: statusMsg.type === 'success' ? '#00c864'
                   : statusMsg.type === 'error'   ? '#ff4444'
                   : '#ffc800',
              fontWeight: 'bold',
            }}
          >
            {statusMsg.text}
          </div>
        </div>
      )}

    </div>
  )
}

export default VaultDashboard
