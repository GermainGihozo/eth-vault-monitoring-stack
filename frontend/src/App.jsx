import { ConnectButton } from '@rainbow-me/rainbowkit'
import { useAccount } from 'wagmi'
import VaultDashboard from './components/VaultDashboard'
import './App.css'

function App() {
  const { isConnected } = useAccount()

  return (
    <div className="App">
      {/* ── Header ── */}
      <header className="App-header">
        <div className="header-content">
          <div className="header-logo">
            <div className="header-logo-icon">🏦</div>
            <div>
              <h1>ETH Vault</h1>
              <span>DeFi Deposit Protocol</span>
            </div>
          </div>
          <ConnectButton />
        </div>
      </header>

      {/* ── Main ── */}
      <main className="main-content">
        {isConnected ? (
          <VaultDashboard />
        ) : (
          <div className="connect-prompt">
            <div className="hero-badge">⚡ UUPS Upgradeable · Audited · Live on Sepolia</div>

            <h2>Deposit ETH.<br />Earn Rewards.</h2>

            <p>
              A secure, upgradeable vault protocol built on Ethereum.
              Deposit ETH and earn time-based rewards — fully transparent on-chain.
            </p>

            <div className="features">
              <div className="feature">
                <div className="feature-icon">🔒</div>
                <h3>Audited Contracts</h3>
                <p>Aderyn-scanned smart contracts with reentrancy guards and access controls.</p>
              </div>
              <div className="feature">
                <div className="feature-icon">💰</div>
                <h3>Earn Yield</h3>
                <p>Time-based reward calculation. The longer you hold, the more you earn.</p>
              </div>
              <div className="feature">
                <div className="feature-icon">🔄</div>
                <h3>Upgradeable</h3>
                <p>UUPS proxy pattern ensures the protocol can evolve without losing your funds.</p>
              </div>
            </div>

            <div className="networks-box">
              <h3>Supported Networks</h3>
              <div className="networks-grid">
                <div className="network-item">
                  <div className="network-dot" />
                  <div>
                    <h4>Sepolia Testnet</h4>
                    <p>Free testing with faucet ETH</p>
                  </div>
                </div>
                <div className="network-item">
                  <div className="network-dot" />
                  <div>
                    <h4>Hardhat Local</h4>
                    <p>Local development environment</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

export default App
