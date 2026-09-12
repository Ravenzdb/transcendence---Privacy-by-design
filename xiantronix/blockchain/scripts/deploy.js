// ============================================
// XIANTRONIX SMART CONTRACTS DEPLOYMENT SCRIPT
// ============================================

const { ethers, deployments, getNamedAccounts, network } = require("hardhat");
const { writeFileSync } = require("fs");
const { join } = require("path");

// ============================================
// DEPLOYMENT CONFIGURATION
// ============================================

const CONFIG = {
  // Token configuration
  token: {
    name: "Xiantronix Coin",
    symbol: "XTC",
    initialSupply: ethers.parseEther("1000000000"), // 1 billion XTC
    decimals: 18
  },
  
  // Deployment paths
  paths: {
    artifacts: "./artifacts",
    deployments: "./deployments",
    addresses: "./addresses.json"
  },
  
  // Network-specific addresses
  networks: {
    hardhat: {
      rewardsWallet: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
      platformFeeWallet: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2"
    },
    localhost: {
      rewardsWallet: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
      platformFeeWallet: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2"
    },
    goerli: {
      rewardsWallet: "0xYourGoerliRewardsWallet",
      platformFeeWallet: "0xYourGoerliPlatformFeeWallet"
    },
    sepolia: {
      rewardsWallet: "0xYourSepoliaRewardsWallet",
      platformFeeWallet: "0xYourSepoliaPlatformFeeWallet"
    },
    mainnet: {
      rewardsWallet: "0xYourMainnetRewardsWallet",
      platformFeeWallet: "0xYourMainnetPlatformFeeWallet"
    },
    polygon: {
      rewardsWallet: "0xYourPolygonRewardsWallet",
      platformFeeWallet: "0xYourPolygonPlatformFeeWallet"
    },
    polygonMumbai: {
      rewardsWallet: "0xYourMumbaiRewardsWallet",
      platformFeeWallet: "0xYourMumbaiPlatformFeeWallet"
    }
  }
};

// ============================================
// MAIN DEPLOYMENT FUNCTION
// ============================================

async function main() {
  console.log("\n" + "=".repeat(80));
  console.log("XIANTRONIX SMART CONTRACTS DEPLOYMENT");
  console.log("=".repeat(80) + "\n");

  // Get named accounts
  const { deployer } = await getNamedAccounts();
  const networkName = network.name;
  
  console.log(`Network: ${networkName}`);
  console.log(`Deployer: ${deployer}\n`);

  // Get network-specific configuration
  const networkConfig = CONFIG.networks[networkName] || CONFIG.networks.hardhat;
  
  // ============================================
  // DEPLOY XIANTRONIX TOKEN (XTC)
  // ============================================
  
  console.log("-".repeat(80));
  console.log("1. DEPLOYING XIANTRONIX TOKEN (XTC)");
  console.log("-".repeat(80));
  
  const XiantronixToken = await ethers.getContractFactory("XiantronixToken");
  const xtcToken = await XiantronixToken.deploy(
    deployer, // initial owner
    networkConfig.rewardsWallet // rewards wallet
  );
  
  await xtcToken.waitForDeployment();
  const xtcTokenAddress = await xtcToken.getAddress();
  
  console.log(`✅ XiantronixToken deployed to: ${xtcTokenAddress}`);
  console.log(`   Transaction Hash: ${xtcToken.deploymentTransaction().hash}`);
  console.log(`   Initial Supply: ${ethers.formatEther(await xtcToken.getTotalSupply())} XTC`);
  console.log();

  // ============================================
  // DEPLOY STAKING POOL
  // ============================================
  
  console.log("-".repeat(80));
  console.log("2. DEPLOYING STAKING POOL");
  console.log("-".repeat(80));
  
  const StakingPool = await ethers.getContractFactory("StakingPool");
  const stakingPool = await StakingPool.deploy(
    xtcTokenAddress, // XTC token address
    networkConfig.platformFeeWallet // platform fee wallet
  );
  
  await stakingPool.waitForDeployment();
  const stakingPoolAddress = await stakingPool.getAddress();
  
  console.log(`✅ StakingPool deployed to: ${stakingPoolAddress}`);
  console.log(`   Transaction Hash: ${stakingPool.deploymentTransaction().hash}`);
  console.log();

  // ============================================
  // VERIFY CONTRACTS
  // ============================================
  
  if (networkName !== "hardhat" && networkName !== "localhost") {
    console.log("-".repeat(80));
    console.log("3. VERIFYING CONTRACTS");
    console.log("-".repeat(80));
    
    try {
      await hre.run("verify:verify", {
        address: xtcTokenAddress,
        constructorArguments: [
          deployer,
          networkConfig.rewardsWallet
        ]
      });
      console.log(`✅ XiantronixToken verified on ${networkName}`);
    } catch (e) {
      console.log(`⚠️  XiantronixToken verification failed: ${e.message}`);
    }
    
    try {
      await hre.run("verify:verify", {
        address: stakingPoolAddress,
        constructorArguments: [
          xtcTokenAddress,
          networkConfig.platformFeeWallet
        ]
      });
      console.log(`✅ StakingPool verified on ${networkName}`);
    } catch (e) {
      console.log(`⚠️  StakingPool verification failed: ${e.message}`);
    }
    
    console.log();
  }

  // ============================================
  // SAVE DEPLOYMENT ADDRESSES
  // ============================================
  
  console.log("-".repeat(80));
  console.log("4. SAVING DEPLOYMENT ADDRESSES");
  console.log("-".repeat(80));
  
  const addresses = {
    network: networkName,
    deployer: deployer,
    timestamp: new Date().toISOString(),
    contracts: {
      XiantronixToken: {
        address: xtcTokenAddress,
        abi: XiantronixToken.interface.format("json")
      },
      StakingPool: {
        address: stakingPoolAddress,
        abi: StakingPool.interface.format("json")
      }
    },
    config: {
      rewardsWallet: networkConfig.rewardsWallet,
      platformFeeWallet: networkConfig.platformFeeWallet
    }
  };
  
  // Save to file
  const addressesPath = join(__dirname, "..", CONFIG.paths.addresses);
  writeFileSync(addressesPath, JSON.stringify(addresses, null, 2));
  
  console.log(`✅ Deployment addresses saved to: ${addressesPath}`);
  console.log();

  // ============================================
  // DISPLAY DEPLOYMENT SUMMARY
  // ============================================
  
  console.log("=".repeat(80));
  console.log("DEPLOYMENT SUMMARY");
  console.log("=".repeat(80));
  console.log(`Network: ${networkName}`);
  console.log(`Deployer: ${deployer}`);
  console.log();
  console.log("Contracts:");
  console.log(`  ✅ XiantronixToken: ${xtcTokenAddress}`);
  console.log(`  ✅ StakingPool: ${stakingPoolAddress}`);
  console.log();
  console.log("Configuration:");
  console.log(`  💰 Rewards Wallet: ${networkConfig.rewardsWallet}`);
  console.log(`  🏢 Platform Fee Wallet: ${networkConfig.platformFeeWallet}`);
  console.log();
  console.log("Token Details:");
  console.log(`  🪙 Name: ${CONFIG.token.name}`);
  console.log(`  🪙 Symbol: ${CONFIG.token.symbol}`);
  console.log(`  🪙 Initial Supply: ${ethers.formatEther(CONFIG.token.initialSupply)} XTC`);
  console.log();
  console.log("=".repeat(80));
  console.log("DEPLOYMENT COMPLETE!");
  console.log("=".repeat(80) + "\n");

  // ============================================
  // RETURN ADDRESSES
  // ============================================
  
  return {
    xtcToken: {
      address: xtcTokenAddress,
      contract: xtcToken
    },
    stakingPool: {
      address: stakingPoolAddress,
      contract: stakingPool
    }
  };
}

// ============================================
// ERROR HANDLING
// ============================================

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n❌ DEPLOYMENT FAILED:", error);
    console.error(error.stack);
    process.exit(1);
  });

// ============================================
// EXPORT FOR TESTING
// ============================================

module.exports = {
  main,
  CONFIG
};
