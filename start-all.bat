@echo off
echo ==========================================
echo   ETH Vault - Full Stack Startup
echo ==========================================

echo.
echo [1/3] Starting Docker services...
docker-compose -f docker-compose.simple.yml up -d --build
if errorlevel 1 (
    echo ERROR: Docker services failed to start
    pause
    exit /b 1
)

echo.
echo [2/3] Waiting for Hardhat node to be ready...
:WAIT_LOOP
timeout /t 5 /nobreak >nul
docker inspect q1-hardhat-node-1 --format "{{.State.Health.Status}}" 2>nul | findstr "healthy" >nul
if errorlevel 1 (
    echo   Still waiting...
    goto WAIT_LOOP
)
echo   Hardhat node is healthy!

echo.
echo [3/3] Deploying vault contract from host...
cd contracts
npm run deploy:local
if errorlevel 1 (
    echo ERROR: Contract deployment failed
    cd ..
    pause
    exit /b 1
)
cd ..

echo.
echo ==========================================
echo   All services running!
echo ==========================================
echo.
echo   Frontend:    http://localhost:3001
echo   Grafana:     http://localhost:3002  (admin/admin)
echo   Prometheus:  http://localhost:9090
echo   Metrics API: http://localhost:8080/stats
echo   Hardhat RPC: http://localhost:8545
echo.
echo   Run frontend: cd frontend ^&^& npm run dev
echo ==========================================
pause