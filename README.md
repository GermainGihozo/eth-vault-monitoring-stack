# ETH Vault Monitoring Stack

A full-stack DeFi vault built on Ethereum with UUPS upgradeable smart contracts, a React frontend, and a complete observability stack (Prometheus + Grafana) — all containerized with Docker.

---

## Architecture

```
┌──────────────────┐     ┌──────────────────┐     ┌──────────────────────┐
│  React Frontend  │     │  Smart Contracts  │     │     Monitoring       │
│                  │     │                  │     │                      │
│  Wagmi + Viem    │◄───►│  VaultV1.sol     │◄───►│  Prometheus :9090    │
│  RainbowKit      │     │  VaultV2.sol     │     │  Grafana     :3002   │
│  localhost:3001  │     │  UUPS Proxy      │     │  Exporter    :8080   │
└──────────────────┘     └──────────────────┘     └──────────────────────┘
                                  ▲
                    ┌─────────────────────────┐
                    │     Docker Compose       │
                    │  hardhat-node   :8545    │
                    │  vault-exporter :8080    │
                    │  prometheus     :9090    │
                    │  grafana        :3002    │
                    └─────────────────────────┘
```

---

## Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (running)
- [Node.js 18+](https://nodejs.org/)
- [MetaMask](https://metamask.io/) browser extension
- Git

---

## Running the App

### Step 1 — Clone the repository

```bash
git clone https://github.com/GermainGihozo/eth-vault-monitoring-stack.git
cd eth-vault-monitoring-stack
```

### Step 2 — Configure environment

```bash
cp contracts/.env.example contracts/.env
```

Edit `contracts/.env` and fill in your values:

```env
PRIVATE_KEY=your_wallet_private_key_without_0x
SEPOLIA_RPC_URL=https://sepolia.gateway.tenderly.co
ETHERSCAN_API_KEY=your_etherscan_api_key
```

> For local development only, you can leave `PRIVATE_KEY` as the placeholder — Hardhat provides funded test accounts automatically.

### Step 3 — Start Docker services

```bash
docker-compose -f docker-compose.simple.yml up -d --build
```

Wait for all containers to become healthy (about 30–60 seconds):

```bash
docker-compose -f docker-compose.simple.yml ps
```

All four services should show `(healthy)`:

```
NAME                  SERVICE        STATUS
q1-hardhat-node-1     hardhat-node   Up (healthy)
q1-vault-exporter-1   vault-exporter Up (healthy)
q1-prometheus-1       prometheus     Up (healthy)
q1-grafana-1          grafana        Up (healthy)
```

### Step 4 — Deploy the vault contract

```bash
cd contracts
npm install
npm run deploy:local
```

You should see:

```
✅ VaultV1 deployed successfully!
📍 Proxy address: 0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512
Reward multiplier: 100
🎉 Deployment completed successfully!
```

### Step 5 — Start the frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at **http://localhost:3001**

---

## Service URLs

| Service | URL | Credentials |
|---------|-----|-------------|
| Frontend | http://localhost:3001 | — |
| Grafana | http://localhost:3002 | admin / admin |
| Prometheus | http://localhost:9090 | — |
| Vault Metrics API | http://localhost:8080/stats | — |
| Hardhat RPC | http://localhost:8545 | — |

---

## Using the Frontend

### Connect MetaMask to Hardhat Local

1. Open MetaMask → click the network dropdown → **Add a custom network**
2. Fill in:
   - **Network name**: `Hardhat Local`
   - **RPC URL**: `http://localhost:8545`
   - **Chain ID**: `31337`
   - **Currency symbol**: `ETH`
3. Import a test account using this private key (Account #0, has 10 000 ETH):
   ```
   0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
   ```

### Making a deposit

1. Open http://localhost:3001
2. Click **Connect Wallet** and select your MetaMask account
3. In the **Deposit ETH** card, enter an amount (e.g. `1`)
4. Click **Deposit ETH** and confirm in MetaMask
5. Your balance updates automatically after confirmation

### Withdrawing

1. In the **Withdraw ETH** card, enter an amount or click **Max** to withdraw everything
2. Click **Withdraw** and confirm in MetaMask
3. Balance updates automatically

### Connecting to Sepolia

1. Switch MetaMask to **Sepolia Testnet**
2. The frontend automatically uses the deployed contract at:
   `0xEAebE827C8A3A4E98dFA802FC719eeBe46f06276`
3. Get free Sepolia ETH from https://sepoliafaucet.com

---

## Using Prometheus

Prometheus scrapes metrics from the vault exporter every 10 seconds.

### Open Prometheus

Go to **http://localhost:9090**

### Key vault metrics

| Metric | Description |
|--------|-------------|
| `vault_total_eth_locked` | Total ETH currently deposited in the vault |
| `vault_transaction_success_rate` | Success rate of all transactions (0–1) |
| `vault_reward_multiplier` | Current APY in basis points (100 = 1%) |
| `vault_total_depositors` | Number of unique depositor addresses |
| `vault_contract_connected` | 1 = contract online, 0 = offline |
| `ethereum_block_number` | Current block number on the local chain |

### Running a query

1. Go to http://localhost:9090
2. Click the **Graph** tab
3. Type a metric in the search box, for example:
   ```
   vault_total_eth_locked
   ```
4. Click **Execute** — you'll see the current value
5. Switch to the **Graph** view to see it over time

### Check scrape targets

Go to **http://localhost:9090/targets** — you should see `vault-exporter:8080` with state `UP`.

If it shows `DOWN`, restart the exporter:

```bash
docker restart q1-vault-exporter-1
```

---

## Using Grafana

Grafana visualizes the Prometheus metrics in a pre-built real-time dashboard.

### Open Grafana

Go to **http://localhost:3002** and log in with `admin` / `admin`

### Add Prometheus as a data source (first time only)

1. Click **☰ menu** → **Connections** → **Data sources**
2. Click **Add data source** → select **Prometheus**
3. Set the URL to:
   ```
   http://prometheus:9090
   ```
4. Click **Save & test** — you should see **"Successfully queried the Prometheus API"**

### Import the vault dashboard

The dashboard is imported automatically via the Grafana API when you run the stack. If it's missing (e.g. after a volume wipe), re-import it by running this from the project root:

```powershell
# PowerShell
$bytes = [System.Text.Encoding]::UTF8.GetBytes("admin:admin")
$b64   = [Convert]::ToBase64String($bytes)
$ds    = Invoke-WebRequest -Uri "http://localhost:3002/api/datasources" -Headers @{ "Authorization" = "Basic $b64" } -UseBasicParsing | ConvertFrom-Json
Write-Host "Datasource UID:" $ds[0].uid
```

Then use the UID to import the dashboard JSON from `monitoring/grafana/dashboards/vault-dashboard.json` via **Dashboards → Import**.

### Dashboard panels

| Panel | Metric | What it shows |
|-------|--------|---------------|
| Total ETH Locked | `vault_total_eth_locked` | Live ETH deposited in the vault |
| Transaction Success Rate | `vault_transaction_success_rate * 100` | % of successful transactions |
| Reward Multiplier (APY %) | `vault_reward_multiplier / 100` | Current annual yield |
| ETH Locked Over Time | `vault_total_eth_locked` | Time-series chart |
| Success Rate Over Time | `vault_transaction_success_rate * 100` | Time-series chart |
| Current Block Number | `ethereum_block_number` | Live block counter |
| Total Depositors | `vault_total_depositors` | Unique users |
| Contract Status | `vault_contract_connected` | ONLINE / OFFLINE |

### Watching live data

1. Open the dashboard at http://localhost:3002/d/eth-vault-monitoring
2. The dashboard auto-refreshes every **5 seconds**
3. Make a deposit on the frontend — within 10 seconds you'll see **Total ETH Locked** increase and **Transaction Success Rate** stay at 100%

### Creating a custom panel

1. Click **Edit** (top right of the dashboard)
2. Click **Add** → **Visualization**
3. Select **Prometheus** as the data source
4. Enter any metric query, for example:
   ```
   rate(vault_transactions_total[1m]) * 60
   ```
5. Choose a visualization type (Stat, Time series, Gauge, etc.)
6. Click **Apply** then **Save dashboard**

---

## Smart Contract Security

The contracts were audited with [Aderyn](https://github.com/Cyfrin/aderyn) before deployment.

```bash
cd contracts
npm run audit
```

The full report is at `contracts/aderyn_report.md`.

Key security features:
- `_disableInitializers()` in constructor prevents uninitialized implementation attacks
- `ReentrancyGuard` on `withdraw()` prevents reentrancy
- `onlyOwner` on `_authorizeUpgrade()` prevents unauthorized upgrades
- No integer overflow risk — Solidity 0.8.x built-in checks

---

## Upgrading the Contract (V1 → V2)

```bash
cd contracts
npm run upgrade
```

This deploys VaultV2 and upgrades the proxy. User balances and `totalEthLocked` are preserved — only the logic changes (reward multiplier doubles in V2).

---

## Project Structure

```
eth-vault-monitoring-stack/
├── contracts/
│   ├── contracts/
│   │   ├── VaultV1.sol          # UUPS vault implementation
│   │   └── VaultV2.sol          # Upgraded implementation
│   ├── scripts/
│   │   ├── deploy-local.js      # Local deployment
│   │   ├── deploy-multichain.js # Sepolia deployment
│   │   └── upgrade.js           # Upgrade script
│   ├── test/
│   │   └── Vault.test.js        # Contract tests
│   ├── aderyn_report.md         # Security audit report
│   └── hardhat.config.js
├── frontend/
│   └── src/
│       ├── App.jsx
│       ├── App.css
│       └── components/
│           └── VaultDashboard.jsx
├── monitoring/
│   ├── exporter/
│   │   └── index.js             # Custom Prometheus exporter
│   ├── grafana/
│   │   ├── dashboards/
│   │   │   └── vault-dashboard.json
│   │   └── provisioning/
│   └── prometheus.yml
├── docker-compose.simple.yml    # Main Docker orchestration
├── start-all.bat                # One-click startup (Windows)
└── README.md
```

---

## Stopping the Stack

```bash
# Stop all containers (keeps data)
docker-compose -f docker-compose.simple.yml stop

# Stop and remove containers + volumes (full reset)
docker-compose -f docker-compose.simple.yml down --volumes
```

> **Note:** The Hardhat node resets its chain state on every restart. Re-run `npm run deploy:local` after each restart to redeploy the contract.

---

## Troubleshooting

**Grafana shows "No data"**
→ Check Prometheus targets at http://localhost:9090/targets
→ Restart the exporter: `docker restart q1-vault-exporter-1`

**Contract not found on frontend**
→ Re-run `cd contracts && npm run deploy:local`

**Docker services not starting**
→ Make sure Docker Desktop is fully running before executing `docker-compose up`

**MetaMask shows wrong network**
→ Switch to Hardhat Local (Chain ID 31337) or Sepolia (Chain ID 11155111)

---

## License

MIT — see [LICENSE](LICENSE)
