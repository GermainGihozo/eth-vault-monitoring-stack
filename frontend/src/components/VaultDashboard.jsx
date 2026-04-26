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

  // Re-fetch on every new block
  const { data: currentBlock } = useBlockNumber({ watch: true })

  // ── Contract reads ─────────────────────────────────────────────────────
  const { data: userBalance, refetch: refetchBalance } = useReadContract({
    address: vaultAddress, abi: VAULT_ABI, functionName: 'getBalance',
    args: [address], query: { enabled: !!address && !!vaultAddress },
  })
  const { data: userDeposit, refetch: refetchDeposit } = useReadContract({
    address: vaultAddress, abi: VAULT_ABI, functionName: 'deposits',
    args: [address], query: { enabled: !!address && !!vaultAddress },
  })
  const { data: pendingReward, refetch: refetchReward } = useReadContract({
    address: vaultAddress, abi: VAULT_ABI, functionName: 'calculateReward',
    args: [address], query: { enabled: !!address && !!vaultAddress },
  })
  const { data: totalEthLocked, refetch: refetchTotal } = useReadContract({
    address: vaultAddress, abi: VAULT_ABI, functionName: 'totalEthLocked',
    query: { enabled: !!vaultAddress },
  })
  const { data: rewardMultiplier } = useReadContract({
    address: vaultAddress, abi: VAULT_ABI, functionName: 'rewardMultiplier',
    query: { enabled: !!vaultAddress },
  })
  const { data: contractVersion } = useReadContract({
    address: vaultAddress, abi: VAULT_ABI, functionName: 'version',
    query: { enabled: !!vaultAddress },
  })

  // Refetch on every block
  useEffect(() => {
    if (currentBlock && address) {
      refetchBalance(); refetchDeposit(); refetchReward(); refetchTotal()
    }
  }, [currentBlock, address])

  // ── Write hooks ────────────────────────────────────────────────────────
  const { writeContract: deposit, data: depositHash, isPending: isDepositPending, error: depositError, reset: resetDeposit } = useWriteContract()
  const { writeContract: withdraw, data: withdrawHash, isPending: isWithdrawPending, error: withdrawError, reset: resetWithdraw } = useWriteContract()

  const { isLoading: isDepositConfirming, isSuccess: isDepositConfirmed } = useWaitForTransactionReceipt({ hash: depositHash })
  const { isLoading: isWithdrawConfirming, isSuccess: isWithdrawConfirmed } = useWaitForTransactionReceipt({ hash: withdrawHash })

  useEffect(() => {
    if (isDepositConfirmed) {
      refetchBalance(); refetchDeposit(); refetchReward(); refetchTotal()
      setDepositAmount('')
      setStatusMsg({ type: 'success', text: '✅ Deposit confirmed! Balance updated.' })
      setTimeout(() => setStatusMsg(null), 5000)
    }
  }, [isDepositConfirmed])

  useEffect(() => {
    if (isWithdrawConfirmed) {
      refetchBalance(); refetchDeposit(); refetchReward(); refetchTotal()
      setWithdrawAmount('')
      setStatusMsg({ type: 'success', text: '✅ Withdrawal confirmed! Balance updated.' })
      setTimeout(() => setStatusMsg(null), 5000)
    }
  }, [isWithdrawConfirmed])

  useEffect(() => {
    if (depositError) {
      setStatusMsg({ type: 'error', text: `❌ ${depositError.shortMessage || depositError.message}` })
      resetDeposit()
    }
  }, [depositError])

  useEffect(() => {
    if (withdrawError) {
      setStatusMsg({ type: 'error', text: `❌ ${withdrawError.shortMessage || withdrawError.message}` })
      resetWithdraw()
    }
  }, [withdrawError])

  // ── Handlers ───────────────────────────────────────────────────────────
  const handleDeposit = () => {
    if (!depositAmount || parseFloat(depositAmount) <= 0) return
    setStatusMsg({ type: 'pending', text: '⏳ Waiting for confirmation...' })
    deposit({ address: vaultAddress, abi: VAULT_ABI, functionName: 'deposit', value: parseEther(depositAmount) })
  }

  const handleWithdraw = () => {
    if (!withdrawAmount) return
    setStatusMsg({ type: 'pending', text: '⏳ Waiting for confirmation...' })
    const amount = withdrawAmount === 'all' ? 0n : parseEther(withdrawAmount)
    withdraw({ address: vaultAddress, abi: VAULT_ABI, functionName: 'withdraw', args: [amount] })
  }

  // ── Helpers ────────────────────────────────────────────────────────────
  const fmt = (wei, d = 4) =>
    wei !== undefined && wei !== null ? parseFloat(formatEther(wei)).toFixed(d) : '0.' + '0'.repeat(d)

  const getNetworkName = (id) => {
    if (id === 11155111) return 'Sepolia'
    if (id === 31337)    return 'Hardhat Local'
    return `Chain ${id}`
  }

  const isSupportedNetwork = chainId === 11155111 || chainId === 31337
  const isContractDeployed = !!vaultAddress
  const isBusy = isDepositPending || isDepositConfirming || isWithdrawPending || isWithdrawConfirming

  // ── Guards ─────────────────────────────────────────────────────────────
  if (!isSupportedNetwork) {
    return (
      <div className="dashboard">
        <div className="card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '3rem' }}>
          <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🚫</div>
          <h3 style={{ fontSize: '1.25rem', color: 'var(--red)', marginBottom: '0.5rem' }}>Unsupported Network</h3>
          <p style={{ color: 'var(--text-secondary)' }}>Switch to <strong>Sepolia Testnet</strong> or <strong>Hardhat Local</strong> in MetaMask.</p>
        </div>
      </div>
    )
  }

  if (!isContractDeployed) {
    return (
      <div className="dashboard">
        <div className="card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '3rem' }}>
          <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>⚠️</div>
          <h3 style={{ fontSize: '1.25rem', color: 'var(--yellow)', marginBottom: '0.5rem' }}>Contract Not Deployed</h3>
          <p style={{ color: 'var(--text-secondary)' }}>No vault contract found on {getNetworkName(chainId)}.</p>
        </div>
      </div>
    )
  }

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <>
      {/* Dashboard header */}
      <div className="dashboard-header">
        <div>
          <h2>Vault Dashboard</h2>
          <p>Connected to {getNetworkName(chainId)} · {vaultAddress?.slice(0,6)}...{vaultAddress?.slice(-4)}</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div className="live-badge">
            <div className="live-dot" />
            Live · Block #{currentBlock?.toString() ?? '...'}
          </div>
          <span className="network-badge">
            <span>●</span> {getNetworkName(chainId)}
          </span>
        </div>
      </div>

      <div className="dashboard">

        {/* ── Your Balance ── */}
        <div className="card">
          <h3><span>💰</span> Your Balance</h3>

          <div className="balance-display">
            {fmt(userBalance)}<span className="balance-unit">ETH</span>
          </div>

          <div className="reward-display">
            ✨ Pending rewards: {fmt(pendingReward, 6)} ETH
          </div>

          <div className="divider" />

          <div className="stats-grid">
            <div className="stat-item">
              <div className="stat-value">{fmt(userDeposit?.[0])}</div>
              <div className="stat-label">Principal (ETH)</div>
            </div>
            <div className="stat-item">
              <div className="stat-value">
                {userDeposit?.[1] && Number(userDeposit[1]) > 0
                  ? new Date(Number(userDeposit[1]) * 1000).toLocaleDateString()
                  : '—'}
              </div>
              <div className="stat-label">Deposit Date</div>
            </div>
          </div>
        </div>

        {/* ── Vault Stats ── */}
        <div className="card">
          <h3><span>📊</span> Vault Statistics</h3>

          <div className="stats-grid">
            <div className="stat-item">
              <div className="stat-value">{fmt(totalEthLocked, 2)}</div>
              <div className="stat-label">Total ETH Locked</div>
            </div>
            <div className="stat-item">
              <div className="stat-value">
                {rewardMultiplier !== undefined ? `${(Number(rewardMultiplier) / 100).toFixed(2)}%` : '...'}
              </div>
              <div className="stat-label">Annual APY</div>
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

        {/* ── Deposit ── */}
        <div className="card">
          <h3><span>📥</span> Deposit ETH</h3>

          <div className="deposit-form">
            <div className="input-group">
              <label>Amount (ETH)</label>
              <input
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

        {/* ── Withdraw ── */}
        <div className="card">
          <h3><span>📤</span> Withdraw ETH</h3>

          <div className="deposit-form">
            <div className="input-group">
              <label>Amount (ETH)</label>
              <input
                type="text"
                placeholder="0.0"
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                disabled={isBusy}
              />
            </div>
            <div className="btn-row">
              <button
                className="btn btn-secondary"
                onClick={handleWithdraw}
                disabled={!withdrawAmount || isBusy}
              >
                {isWithdrawPending || isWithdrawConfirming ? '⏳ Processing...' : 'Withdraw'}
              </button>
              <button
                className="btn btn-ghost"
                onClick={() => setWithdrawAmount('all')}
                disabled={isBusy}
              >
                Max
              </button>
            </div>
          </div>
        </div>

        {/* ── Transaction Status ── */}
        {statusMsg && (
          <div className="card" style={{ gridColumn: '1 / -1' }}>
            <div className={`transaction-status status-${statusMsg.type}`}>
              {statusMsg.text}
            </div>
          </div>
        )}

      </div>
    </>
  )
}

export default VaultDashboard
