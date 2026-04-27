const { ethers, upgrades } = require("hardhat");

/**
 * Sepolia Upgrade Simulation Script
 * 
 * This script simulates the upgrade from VaultV1 to VaultV2 on Sepolia testnet
 * and verifies that Total ETH Locked remains unchanged.
 * 
 * Usage: npm run upgrade:sepolia
 */

async function simulateUpgrade() {
  console.log("🔄 Starting Sepolia Upgrade Simulation...\n");

  // Your deployed contract address
  const VAULT_ADDRESS = "0xEAebE827C8A3A4E98dFA802FC719eeBe46f06276";
  
  try {
    // Get the deployer (the account with the private key in .env)
    const [deployer] = await ethers.getSigners();
    console.log(`Deployer address: ${deployer.address}`);
    console.log(`Deployer balance: ${ethers.formatEther(await ethers.provider.getBalance(deployer.address))} ETH\n`);
    
    // Connect to the deployed V1 contract
    console.log("📋 Pre-Upgrade State Analysis");
    console.log("================================");
    
    const vaultV1 = await ethers.getContractAt("VaultV1", VAULT_ADDRESS);
    
    // Capture pre-upgrade state
    const preUpgrade = {
      totalEthLocked: await vaultV1.totalEthLocked(),
      rewardMultiplier: await vaultV1.rewardMultiplier(),
      version: await vaultV1.version(),
      owner: await vaultV1.owner(),
      deployerBalance: await vaultV1.getBalance(deployer.address)
    };
    
    console.log(`Total ETH Locked: ${ethers.formatEther(preUpgrade.totalEthLocked)} ETH`);
    console.log(`Reward Multiplier: ${preUpgrade.rewardMultiplier} basis points (${Number(preUpgrade.rewardMultiplier) / 100}% APY)`);
    console.log(`Contract Version: ${preUpgrade.version}`);
    console.log(`Contract Owner: ${preUpgrade.owner}`);
    console.log(`Deployer Balance in Vault: ${ethers.formatEther(preUpgrade.deployerBalance)} ETH`);
    
    // Verify ownership
    if (preUpgrade.owner.toLowerCase() !== deployer.address.toLowerCase()) {
      console.log("\n⚠️  Warning: You are not the contract owner!");
      console.log(`Owner: ${preUpgrade.owner}`);
      console.log(`Your address: ${deployer.address}`);
      console.log("Only the owner can upgrade the contract.");
      process.exit(1);
    }
    
    // Perform the upgrade
    console.log("\n🚀 Performing V1 → V2 Upgrade...");
    console.log("==================================");
    console.log("This will:");
    console.log("1. Deploy VaultV2 implementation");
    console.log("2. Update proxy to point to new implementation");
    console.log("3. Preserve all existing state and balances");
    console.log("\nUpgrading...");
    
    const VaultV2 = await ethers.getContractFactory("VaultV2");
    const upgradedVault = await upgrades.upgradeProxy(VAULT_ADDRESS, VaultV2);
    await upgradedVault.waitForDeployment();
    
    console.log("✅ Upgrade transaction completed");
    
    // Initialize V2 features
    console.log("\n🔧 Initializing V2 features...");
    const initTx = await upgradedVault.initializeV2();
    await initTx.wait();
    console.log("✅ V2 initialization completed");
    
    // Capture post-upgrade state
    console.log("\n📊 Post-Upgrade State Verification");
    console.log("===================================");
    
    const postUpgrade = {
      totalEthLocked: await upgradedVault.totalEthLocked(),
      rewardMultiplier: await upgradedVault.rewardMultiplier(),
      version: await upgradedVault.version(),
      upgradeTimestamp: await upgradedVault.upgradeTimestamp(),
      deployerBalance: await upgradedVault.getBalance(deployer.address)
    };
    
    console.log(`Total ETH Locked: ${ethers.formatEther(postUpgrade.totalEthLocked)} ETH`);
    console.log(`Reward Multiplier: ${postUpgrade.rewardMultiplier} basis points (${Number(postUpgrade.rewardMultiplier) / 100}% APY)`);
    console.log(`Contract Version: ${postUpgrade.version}`);
    console.log(`Upgrade Timestamp: ${new Date(Number(postUpgrade.upgradeTimestamp) * 1000).toISOString()}`);
    console.log(`Deployer Balance in Vault: ${ethers.formatEther(postUpgrade.deployerBalance)} ETH`);
    
    // Verification checks
    console.log("\n🔍 Upgrade Verification Results");
    console.log("================================");
    
    const checks = {
      ethPreserved: preUpgrade.totalEthLocked.toString() === postUpgrade.totalEthLocked.toString(),
      versionUpdated: postUpgrade.version === "2.0.0",
      deployerBalancePreserved: preUpgrade.deployerBalance.toString() === postUpgrade.deployerBalance.toString(),
      upgradeTimestampSet: postUpgrade.upgradeTimestamp > 0n,
      multiplierPreserved: preUpgrade.rewardMultiplier.toString() === postUpgrade.rewardMultiplier.toString()
    };
    
    console.log(`✅ Total ETH Locked Preserved: ${checks.ethPreserved ? "PASS ✅" : "FAIL ❌"}`);
    console.log(`   Before: ${ethers.formatEther(preUpgrade.totalEthLocked)} ETH`);
    console.log(`   After:  ${ethers.formatEther(postUpgrade.totalEthLocked)} ETH`);
    
    console.log(`\n✅ Version Updated: ${checks.versionUpdated ? "PASS ✅" : "FAIL ❌"}`);
    console.log(`   Before: ${preUpgrade.version}`);
    console.log(`   After:  ${postUpgrade.version}`);
    
    console.log(`\n✅ User Balance Preserved: ${checks.deployerBalancePreserved ? "PASS ✅" : "FAIL ❌"}`);
    console.log(`   Before: ${ethers.formatEther(preUpgrade.deployerBalance)} ETH`);
    console.log(`   After:  ${ethers.formatEther(postUpgrade.deployerBalance)} ETH`);
    
    console.log(`\n✅ Upgrade Timestamp Set: ${checks.upgradeTimestampSet ? "PASS ✅" : "FAIL ❌"}`);
    console.log(`   Timestamp: ${new Date(Number(postUpgrade.upgradeTimestamp) * 1000).toISOString()}`);
    
    console.log(`\n✅ Reward Multiplier Preserved: ${checks.multiplierPreserved ? "PASS ✅" : "FAIL ❌"}`);
    console.log(`   Before: ${preUpgrade.rewardMultiplier} (${Number(preUpgrade.rewardMultiplier) / 100}% APY)`);
    console.log(`   After:  ${postUpgrade.rewardMultiplier} (${Number(postUpgrade.rewardMultiplier) / 100}% APY)`);
    
    // Test new V2 functionality
    console.log("\n🆕 Testing V2 New Features");
    console.log("===========================");
    
    // Test getPrincipal function (new in V2)
    const deployerPrincipal = await upgradedVault.getPrincipal(deployer.address);
    console.log(`✅ getPrincipal() works: ${ethers.formatEther(deployerPrincipal)} ETH`);
    
    // Get implementation address
    const implementationAddress = await upgrades.erc1967.getImplementationAddress(VAULT_ADDRESS);
    console.log(`\n📍 New Implementation Address: ${implementationAddress}`);
    
    // Generate upgrade report
    const network = await ethers.provider.getNetwork();
    const upgradeReport = {
      timestamp: new Date().toISOString(),
      network: `Sepolia Testnet (Chain ID: ${network.chainId})`,
      proxyAddress: VAULT_ADDRESS,
      implementationAddress: implementationAddress,
      deployer: deployer.address,
      preUpgrade: {
        totalEthLocked: ethers.formatEther(preUpgrade.totalEthLocked),
        rewardMultiplier: preUpgrade.rewardMultiplier.toString(),
        apyPercentage: Number(preUpgrade.rewardMultiplier) / 100,
        version: preUpgrade.version,
        deployerBalance: ethers.formatEther(preUpgrade.deployerBalance)
      },
      postUpgrade: {
        totalEthLocked: ethers.formatEther(postUpgrade.totalEthLocked),
        rewardMultiplier: postUpgrade.rewardMultiplier.toString(),
        apyPercentage: Number(postUpgrade.rewardMultiplier) / 100,
        version: postUpgrade.version,
        deployerBalance: ethers.formatEther(postUpgrade.deployerBalance),
        upgradeTimestamp: new Date(Number(postUpgrade.upgradeTimestamp) * 1000).toISOString()
      },
      verification: checks,
      newFeatures: {
        getPrincipalTested: true,
        upgradeTimestampSet: true
      },
      tenderlyMonitoring: {
        dashboardUrl: `https://dashboard.tenderly.co/contract/sepolia/${VAULT_ADDRESS}`,
        note: "Contract is monitored on Tenderly for real-time transaction inspection"
      }
    };
    
    // Save upgrade report
    const fs = require("fs");
    fs.writeFileSync("upgrade-simulation-report.json", JSON.stringify(upgradeReport, null, 2));
    
    console.log("\n🎉 Upgrade Simulation Completed Successfully!");
    console.log("📄 Report saved to: upgrade-simulation-report.json");
    
    if (Object.values(checks).every(check => check)) {
      console.log("\n✅ ALL CHECKS PASSED - Upgrade is safe for production");
      console.log("\n📊 Summary:");
      console.log(`   • Total ETH Locked: ${ethers.formatEther(postUpgrade.totalEthLocked)} ETH (preserved)`);
      console.log(`   • Contract Version: ${postUpgrade.version} (upgraded)`);
      console.log(`   • User Balances: All preserved`);
      console.log(`   • New Features: Working`);
      console.log(`\n🔗 View on Tenderly: https://dashboard.tenderly.co/contract/sepolia/${VAULT_ADDRESS}`);
      console.log(`🔗 View on Etherscan: https://sepolia.etherscan.io/address/${VAULT_ADDRESS}`);
    } else {
      console.log("\n❌ SOME CHECKS FAILED - Review upgrade before production");
    }
    
  } catch (error) {
    console.error("\n❌ Upgrade simulation failed:", error.message);
    
    if (error.message.includes("Ownable")) {
      console.log("\n💡 Tip: Only the contract owner can upgrade.");
      console.log("   Make sure you're using the correct private key in .env");
    }
    
    if (error.message.includes("InvalidInitialization")) {
      console.log("\n💡 Tip: V2 has already been initialized.");
      console.log("   The upgrade was successful, but initializeV2() was already called.");
    }
    
    process.exit(1);
  }
}

if (require.main === module) {
  simulateUpgrade()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

module.exports = { simulateUpgrade };
