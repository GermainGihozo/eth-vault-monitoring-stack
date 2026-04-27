const { ethers } = require("hardhat");

/**
 * Script to double the reward multiplier on V2
 * This demonstrates the upgrade requirement: "doubling the rewardMultiplier"
 * 
 * Usage: npx hardhat run scripts/tenderly-double-multiplier.js --network tenderly
 */

async function main() {
  console.log("🔄 Doubling Reward Multiplier on VaultV2...\n");

  // Get the deployed proxy address
  const VAULT_ADDRESS = process.env.VAULT_ADDRESS || "0xEAebE827C8A3A4E98dFA802FC719eeBe46f06276";
  
  console.log(`📋 Vault Address: ${VAULT_ADDRESS}`);
  
  try {
    // Connect to the vault (should be V2 after upgrade)
    const vault = await ethers.getContractAt("VaultV2", VAULT_ADDRESS);
    
    // Check version
    const version = await vault.version();
    console.log(`Contract Version: ${version}`);
    
    if (version !== "2.0.0") {
      console.log("⚠️  Warning: Contract is not V2. Run upgrade first.");
      console.log("   Run: npx hardhat run scripts/upgrade.js --network tenderly");
      process.exit(1);
    }
    
    // Get current state
    console.log("\n📊 Current State:");
    const currentMultiplier = await vault.rewardMultiplier();
    const totalEthLocked = await vault.totalEthLocked();
    
    console.log(`Current Reward Multiplier: ${currentMultiplier} basis points (${Number(currentMultiplier) / 100}% APY)`);
    console.log(`Total ETH Locked: ${ethers.formatEther(totalEthLocked)} ETH`);
    
    // Calculate new multiplier (double it)
    const newMultiplier = currentMultiplier * 2n;
    console.log(`\n🎯 Target Reward Multiplier: ${newMultiplier} basis points (${Number(newMultiplier) / 100}% APY)`);
    
    // Confirm action
    console.log("\n⏳ Updating reward multiplier...");
    
    // Update the multiplier (only owner can do this)
    const tx = await vault.setRewardMultiplier(newMultiplier);
    console.log(`Transaction hash: ${tx.hash}`);
    
    // Wait for confirmation
    const receipt = await tx.wait();
    console.log(`✅ Transaction confirmed in block ${receipt.blockNumber}`);
    
    // Verify the change
    console.log("\n🔍 Verifying Update:");
    const updatedMultiplier = await vault.rewardMultiplier();
    const updatedTotalEthLocked = await vault.totalEthLocked();
    
    console.log(`Updated Reward Multiplier: ${updatedMultiplier} basis points (${Number(updatedMultiplier) / 100}% APY)`);
    console.log(`Total ETH Locked: ${ethers.formatEther(updatedTotalEthLocked)} ETH`);
    
    // Verification checks
    const checks = {
      multiplierDoubled: updatedMultiplier === newMultiplier,
      ethPreserved: totalEthLocked.toString() === updatedTotalEthLocked.toString(),
      correctValue: updatedMultiplier === currentMultiplier * 2n
    };
    
    console.log("\n✅ Verification Results:");
    console.log(`Multiplier Doubled: ${checks.multiplierDoubled ? "PASS ✅" : "FAIL ❌"}`);
    console.log(`ETH Locked Preserved: ${checks.ethPreserved ? "PASS ✅" : "FAIL ❌"}`);
    console.log(`Correct Value: ${checks.correctValue ? "PASS ✅" : "FAIL ❌"}`);
    
    if (Object.values(checks).every(check => check)) {
      console.log("\n🎉 Reward multiplier successfully doubled!");
      console.log("✅ Total ETH Locked remains unchanged");
      console.log("✅ All verification checks passed");
    } else {
      console.log("\n❌ Some verification checks failed");
      process.exit(1);
    }
    
    // Generate report
    const report = {
      timestamp: new Date().toISOString(),
      network: network.name,
      vaultAddress: VAULT_ADDRESS,
      version: version,
      before: {
        rewardMultiplier: currentMultiplier.toString(),
        apyPercentage: Number(currentMultiplier) / 100,
        totalEthLocked: ethers.formatEther(totalEthLocked)
      },
      after: {
        rewardMultiplier: updatedMultiplier.toString(),
        apyPercentage: Number(updatedMultiplier) / 100,
        totalEthLocked: ethers.formatEther(updatedTotalEthLocked)
      },
      verification: checks,
      transactionHash: tx.hash,
      blockNumber: receipt.blockNumber
    };
    
    // Save report
    const fs = require("fs");
    fs.writeFileSync(
      "multiplier-update-report.json",
      JSON.stringify(report, null, 2)
    );
    
    console.log("\n📄 Report saved to: multiplier-update-report.json");
    
  } catch (error) {
    console.error("\n❌ Error:", error.message);
    
    if (error.message.includes("OwnableUnauthorizedAccount")) {
      console.log("\n💡 Tip: Only the contract owner can update the reward multiplier.");
      console.log("   Make sure you're using the deployer account.");
    }
    
    process.exit(1);
  }
}

// Run the script
if (require.main === module) {
  main()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

module.exports = { main };
