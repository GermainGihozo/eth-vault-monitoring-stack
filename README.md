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

## Monitoring Configuration

The monitoring stack has three configurable layers: the Prometheus exporter, Prometheus itself, and Grafana. All config files live in the `monitoring/` directory.

```
monitoring/
├── prometheus.yml                          # Prometheus scrape config
├── exporter/
│   ├── index.js                            # Vault metrics exporter
│   └── package.json
└── grafana/
    ├── provisioning/
    │   ├── datasources/prometheus.yml      # Auto-provision Prometheus datasource
    │   └── dashboards/dashboard.yml        # Auto-provision dashboard loader
    └── dashboards/
        └── vault-dashboard.json            # Pre-built vault dashboard
```

---

### Vault Exporter (`monitoring/exporter/`)

The exporter is a Node.js service that reads on-chain data from the vault contract and exposes it as Prometheus metrics.

#### Environment variables

Set these in `docker-compose.simple.yml` under the `vault-exporter` service, or in a `.env` file when running locally:

| Variable | Default | Description |
|----------|---------|-------------|
| `RPC_URL` | `http://localhost:8545` | JSON-RPC endpoint of the Ethereum node |
| `VAULT_ADDRESS` | `0xe7f1725...` | Deployed vault proxy contract address |
| `PORT` | `8080` | Port the exporter HTTP server listens on |
| `METRICS_INTERVAL` | `10` | How often (seconds) to poll the chain for metrics |
| `DEPLOYMENT_INFO` | _(optional)_ | Path to a `deployment-localhost.json` file — if set, the exporter reads the vault address from this file instead of `VAULT_ADDRESS` |

#### Changing the scrape interval

Edit `METRICS_INTERVAL` in `docker-compose.simple.yml`:

```yaml
vault-exporter:
  environment:
    - METRICS_INTERVAL=5   # poll every 5 seconds instead of 10
```

Then restart the exporter:

```bash
docker restart q1-vault-exporter-1
```

#### Changing the vault address

After redeploying the contract, update `VAULT_ADDRESS`:

```yaml
vault-exporter:
  environment:
    - VAULT_ADDRESS=0xYourNewContractAddress
```

Then force-recreate the container:

```bash
docker-compose -f docker-compose.simple.yml up -d --force-recreate vault-exporter
```

#### Running the exporter locally (without Docker)

```bash
cd monitoring/exporter
npm install

RPC_URL=http://localhost:8545 \
VAULT_ADDRESS=0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512 \
METRICS_INTERVAL=10 \
node index.js
```

Endpoints exposed:

| Endpoint | Description |
|----------|-------------|
| `GET /metrics` | Prometheus-format metrics (scraped by Prometheus) |
| `GET /health` | JSON health check — shows connection status |
| `GET /stats` | JSON summary of all current vault metrics |

---

### Prometheus (`monitoring/prometheus.yml`)

Prometheus collects metrics by scraping the exporter on a schedule.

#### Current scrape config

```yaml
# monitoring/prometheus.yml

global:
  scrape_interval: 15s       # default interval for all jobs
  evaluation_interval: 15s   # how often to evaluate alerting rules

scrape_configs:
  - job_name: 'vault-exporter'
    static_configs:
      - targets: ['vault-exporter:8080']
    scrape_interval: 10s     # override: scrape vault metrics every 10s
    metrics_path: /metrics

  - job_name: 'prometheus'
    static_configs:
      - targets: ['localhost:9090']   # Prometheus scrapes itself

  - job_name: 'hardhat-node'
    static_configs:
      - targets: ['hardhat-node:8545']
    scrape_interval: 30s
    metrics_path: /metrics
```

#### Changing the scrape interval

Edit `monitoring/prometheus.yml` and change `scrape_interval` under the `vault-exporter` job:

```yaml
- job_name: 'vault-exporter'
  scrape_interval: 5s    # scrape every 5 seconds
```

Then reload Prometheus without restarting:

```bash
curl -X POST http://localhost:9090/-/reload
```

Or restart the container:

```bash
docker restart q1-prometheus-1
```

#### Adding a new scrape target

To monitor another service, add a new job to `monitoring/prometheus.yml`:

```yaml
- job_name: 'my-service'
  static_configs:
    - targets: ['my-service:PORT']
  metrics_path: /metrics
  scrape_interval: 15s
```

#### Setting up alerting rules

Create a file `monitoring/alert-rules.yml`:

```yaml
groups:
  - name: vault-alerts
    rules:
      - alert: VaultContractOffline
        expr: vault_contract_connected == 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "Vault contract is offline"

      - alert: LowTransactionSuccessRate
        expr: vault_transaction_success_rate < 0.95
        for: 2m
        labels:
          severity: warning
        annotations:
          summary: "Transaction success rate dropped below 95%"
```

Then reference it in `monitoring/prometheus.yml`:

```yaml
rule_files:
  - "alert-rules.yml"
```

#### Useful Prometheus queries

```promql
# Current ETH locked
vault_total_eth_locked

# Success rate as percentage
vault_transaction_success_rate * 100

# APY percentage
vault_reward_multiplier / 100

# Transaction rate per minute (last 5 min)
rate(vault_transactions_total[5m]) * 60

# ETH locked change over last hour
delta(vault_total_eth_locked[1h])

# Is the contract online?
vault_contract_connected
```

---

### Grafana (`monitoring/grafana/`)

Grafana reads from Prometheus and renders the dashboards.

#### Datasource provisioning

The file `monitoring/grafana/provisioning/datasources/prometheus.yml` auto-provisions the Prometheus datasource on first startup — no manual setup needed:

```yaml
# monitoring/grafana/provisioning/datasources/prometheus.yml

apiVersion: 1
datasources:
  - name: Prometheus
    type: prometheus
    access: proxy
    url: http://prometheus:9090   # internal Docker network hostname
    isDefault: true
    editable: true
```

To point Grafana at a different Prometheus instance, change the `url` field and restart Grafana:

```bash
docker restart q1-grafana-1
```

#### Dashboard provisioning

The file `monitoring/grafana/provisioning/dashboards/dashboard.yml` tells Grafana where to load dashboard JSON files from:

```yaml
# monitoring/grafana/provisioning/dashboards/dashboard.yml

apiVersion: 1
providers:
  - name: 'default'
    type: file
    updateIntervalSeconds: 10      # reload dashboards every 10s if files change
    allowUiUpdates: true           # allow editing dashboards in the UI
    options:
      path: /var/lib/grafana/dashboards
```

Any `.json` file placed in `monitoring/grafana/dashboards/` is automatically loaded.

#### Grafana environment variables

Set these in `docker-compose.simple.yml` under the `grafana` service:

| Variable | Default | Description |
|----------|---------|-------------|
| `GF_SECURITY_ADMIN_PASSWORD` | `admin` | Admin user password |
| `GF_USERS_ALLOW_SIGN_UP` | `false` | Disable public sign-up |
| `GF_SERVER_HTTP_PORT` | `3000` | Internal port (mapped to 3002 externally) |
| `GF_INSTALL_PLUGINS` | _(list)_ | Comma-separated list of plugins to install on startup |

#### Changing the admin password

```yaml
grafana:
  environment:
    - GF_SECURITY_ADMIN_PASSWORD=mysecurepassword
```

Restart Grafana:

```bash
docker restart q1-grafana-1
```

#### Persisting Grafana data

Grafana stores dashboards, users, and settings in the `grafana_data` Docker volume. This survives container restarts but is wiped by `docker-compose down --volumes`.

To back up Grafana data:

```bash
docker run --rm \
  -v q1_grafana_data:/data \
  -v $(pwd):/backup \
  alpine tar czf /backup/grafana-backup.tar.gz /data
```

To restore:

```bash
docker run --rm \
  -v q1_grafana_data:/data \
  -v $(pwd):/backup \
  alpine tar xzf /backup/grafana-backup.tar.gz -C /
```

#### Changing the dashboard refresh rate

The vault dashboard auto-refreshes every 5 seconds. To change it:

1. Open the dashboard in Grafana
2. Click the **⚙ Dashboard settings** icon (top right)
3. Under **Time options** → set **Auto refresh** to your preferred interval
4. Click **Save dashboard**

Or edit `monitoring/grafana/dashboards/vault-dashboard.json` directly:

```json
{
  "refresh": "10s"
}
```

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

## Tenderly Fork Testing (Recommended)

For safe upgrade testing without spending real ETH, use Tenderly forks:

### Quick Start (5 minutes)

1. **Create a Tenderly account** at [https://tenderly.co](https://tenderly.co)

2. **Create a Sepolia fork** in the Tenderly dashboard

3. **Copy the fork RPC URL** and add to `contracts/.env`:
   ```env
   TENDERLY_FORK_URL=https://rpc.tenderly.co/fork/your-fork-id
   ```

4. **Deploy and test the upgrade**:
   ```bash
   cd contracts
   
   # Deploy V1 to Tenderly fork
   npm run deploy:tenderly
   
   # Run upgrade simulation
   npm run test:upgrade:tenderly
   
   # Optional: Double the reward multiplier
   npm run tenderly:double-multiplier
   ```

5. **Verify results** in the Tenderly dashboard:
   - View all transactions
   - Inspect state changes
   - Debug any issues

### Benefits of Tenderly Testing

✅ **Zero Cost** — No real ETH spent on gas  
✅ **Instant Feedback** — Transactions confirm immediately  
✅ **State Inspection** — See exactly what changed in storage  
✅ **Debugging** — Step through execution with full visibility  
✅ **Safe** — Test dangerous operations without risk  
✅ **Reproducible** — Share fork URL with team  

### Detailed Guides

- **Quick Start**: See [TENDERLY_QUICKSTART.md](./contracts/TENDERLY_QUICKSTART.md)
- **Full Setup**: See [TENDERLY_SETUP_GUIDE.md](./TENDERLY_SETUP_GUIDE.md)
- **Checklist**: See [TENDERLY_CHECKLIST.md](./TENDERLY_CHECKLIST.md)

### Expected Output

```
🔄 Starting Tenderly Fork Upgrade Simulation...

📋 Pre-Upgrade State Analysis
================================
Total ETH Locked: 1.5 ETH
Reward Multiplier: 500 basis points
Contract Version: 1.0.0

🚀 Performing V1 → V2 Upgrade...
✅ Upgrade transaction completed

📊 Post-Upgrade State Verification
===================================
Total ETH Locked: 1.5 ETH ✅ (Preserved)
Contract Version: 2.0.0 ✅ (Updated)

🔍 Upgrade Verification Results
================================
✅ Total ETH Locked Preserved: PASS
✅ Version Updated: PASS
✅ User1 Balance Preserved: PASS
✅ User2 Balance Preserved: PASS
✅ Upgrade Timestamp Set: PASS

🎉 Upgrade Simulation Completed Successfully!
✅ ALL CHECKS PASSED - Upgrade is safe for production
```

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




docker-compose -f docker-compose.simple.yml up -d --build

docker-compose -f docker-compose.simple.yml ps

npm run deploy:local

npm run dev

