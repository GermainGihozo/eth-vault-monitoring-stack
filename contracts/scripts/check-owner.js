const { ethers } = require("hardhat");

async function checkOwner() {
  console.log("🔍 Checking Contract Ownership...\n");
  
  const VAULT_ADDRESS = "0xEAebE827C8A3A4E98dFA802FC719eeBe46f06276";
  
  // Get the signer from .env
  const [signer] = await ethers.getSigners();
  console.log(`Your address (from .env): ${signer.address}`);
  
  // Get the contract
  const vault = await ethers.getContractAt("VaultV1", VAULT_ADDRESS);
  const owner = await vault.owner();
  
  console.log(`Contract owner: ${owner}`);
  console.log(`\nMatch: ${signer.address.toLowerCase() === owner.toLowerCase() ? "✅ YES" : "❌ NO"}`);
  
  if (signer.address.toLowerCase() !== owner.toLowerCase()) {
    console.log("\n⚠️  The private key in your .env does not match the contract owner.");
    console.log("\n💡 Solutions:");
    console.log("1. Use the correct private key (the one used to deploy the contract)");
    console.log("2. Or transfer ownership to your current address");
    console.log("\nTo transfer ownership, the current owner needs to run:");
    console.log(`   vault.transferOwnership("${signer.address}")`);
  } else {
    console.log("\n✅ You are the owner! You can upgrade the contract.");
  }
}

checkOwner().catch(console.error);
