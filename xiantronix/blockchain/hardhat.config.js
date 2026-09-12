require("@nomicfoundation/hardhat-toolbox");
require("hardhat-deploy");
require("hardhat-gas-reporter");
require("@nomicfoundation/hardhat-verify");
require("dotenv").config();

// ============================================
// XIANTRONIX BLOCKCHAIN CONFIGURATION
// ============================================

const { 
  PRIVATE_KEY, 
  ALCHEMY_API_KEY, 
  ETHERSCAN_API_KEY,
  COINMARKETCAP_API_KEY,
  REPORT_GAS 
} = process.env;

// Default private key for development (use environment variable in production)
const DEFAULT_PRIVATE_KEY = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";

// ============================================
// NETWORK CONFIGURATION
// ============================================

module.exports = {
  solidity: {
    version: "0.8.20",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200
      },
      viaIR: true
    }
  },

  defaultNetwork: "hardhat",

  networks: {
    hardhat: {
      // Local development network
      chainId: 31337,
      forking: {
        url: `https://eth-mainnet.g.alchemy.com/v2/${ALCHEMY_API_KEY || ""}`,
        enabled: !!ALCHEMY_API_KEY
      },
      accounts: [
        {
          privateKey: PRIVATE_KEY || DEFAULT_PRIVATE_KEY,
          balance: "10000000000000000000000" // 10,000 ETH
        },
        {
          privateKey: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
          balance: "10000000000000000000000" // 10,000 ETH
        },
        {
          privateKey: "0x5de4111afa1a4b94908f83103eb1f1706f9876cb08575b53f76770895c740900",
          balance: "10000000000000000000000" // 10,000 ETH
        }
      ],
      loggingEnabled: false,
      gasPrice: "auto",
      blockGasLimit: 30000000
    },

    localhost: {
      // Local node
      url: "http://127.0.0.1:8545",
      chainId: 31337,
      accounts: [
        PRIVATE_KEY || DEFAULT_PRIVATE_KEY,
        "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
        "0x5de4111afa1a4b94908f83103eb1f1706f9876cb08575b53f76770895c740900"
      ],
      loggingEnabled: true,
      gasPrice: "auto"
    },

    goerli: {
      // Ethereum Goerli Testnet
      url: `https://eth-goerli.g.alchemy.com/v2/${ALCHEMY_API_KEY}`,
      chainId: 5,
      accounts: [PRIVATE_KEY || DEFAULT_PRIVATE_KEY],
      loggingEnabled: false,
      gasPrice: "auto",
      blockGasLimit: 30000000
    },

    sepolia: {
      // Ethereum Sepolia Testnet
      url: `https://eth-sepolia.g.alchemy.com/v2/${ALCHEMY_API_KEY}`,
      chainId: 11155111,
      accounts: [PRIVATE_KEY || DEFAULT_PRIVATE_KEY],
      loggingEnabled: false,
      gasPrice: "auto",
      blockGasLimit: 30000000
    },

    mainnet: {
      // Ethereum Mainnet
      url: `https://eth-mainnet.g.alchemy.com/v2/${ALCHEMY_API_KEY}`,
      chainId: 1,
      accounts: [PRIVATE_KEY || DEFAULT_PRIVATE_KEY],
      loggingEnabled: false,
      gasPrice: "auto",
      gasMultiplier: 1.2,
      blockGasLimit: 30000000
    },

    polygon: {
      // Polygon Mainnet
      url: `https://polygon-mainnet.g.alchemy.com/v2/${ALCHEMY_API_KEY}`,
      chainId: 137,
      accounts: [PRIVATE_KEY || DEFAULT_PRIVATE_KEY],
      loggingEnabled: false,
      gasPrice: "auto",
      blockGasLimit: 30000000
    },

    polygonMumbai: {
      // Polygon Mumbai Testnet
      url: `https://polygon-mumbai.g.alchemy.com/v2/${ALCHEMY_API_KEY}`,
      chainId: 80001,
      accounts: [PRIVATE_KEY || DEFAULT_PRIVATE_KEY],
      loggingEnabled: false,
      gasPrice: "auto",
      blockGasLimit: 30000000
    }
  },

  // ============================================
  // COMPILER CONFIGURATION
  // ============================================

  namedAccounts: {
    deployer: {
      default: 0,
      1: 0,
      5: 0,
      137: 0,
      80001: 0
    },
    rewardsWallet: {
      default: 1,
      1: "0xYourRewardsWalletAddress",
      5: "0xYourRewardsWalletAddress",
      137: "0xYourRewardsWalletAddress",
      80001: "0xYourRewardsWalletAddress"
    },
    platformFeeWallet: {
      default: 2,
      1: "0xYourPlatformFeeWalletAddress",
      5: "0xYourPlatformFeeWalletAddress",
      137: "0xYourPlatformFeeWalletAddress",
      80001: "0xYourPlatformFeeWalletAddress"
    }
  },

  // ============================================
  // PLUGINS CONFIGURATION
  // ============================================

  gasReporter: {
    enabled: REPORT_GAS ? true : false,
    currency: "USD",
    gasPrice: 21,
    coinmarketcap: COINMARKETCAP_API_KEY,
    maxMethodDiff: 10,
    excludeContracts: ["test/"],
    src: "./contracts"
  },

  etherscan: {
    apiKey: {
      mainnet: ETHERSCAN_API_KEY,
      goerli: ETHERSCAN_API_KEY,
      sepolia: ETHERSCAN_API_KEY,
      polygon: ETHERSCAN_API_KEY,
      polygonMumbai: ETHERSCAN_API_KEY
    },
    customChains: [
      {
        network: "goerli",
        chainId: 5,
        urls: {
          apiURL: "https://api-goerli.etherscan.io/api",
          browserURL: "https://goerli.etherscan.io"
        }
      },
      {
        network: "sepolia",
        chainId: 11155111,
        urls: {
          apiURL: "https://api-sepolia.etherscan.io/api",
          browserURL: "https://sepolia.etherscan.io"
        }
      },
      {
        network: "polygon",
        chainId: 137,
        urls: {
          apiURL: "https://api.polygonscan.com/api",
          browserURL: "https://polygonscan.com"
        }
      },
      {
        network: "polygonMumbai",
        chainId: 80001,
        urls: {
          apiURL: "https://api-testnet.polygonscan.com/api",
          browserURL: "https://mumbai.polygonscan.com"
        }
      }
    ]
  },

  // ============================================
  // DEPLOYMENT CONFIGURATION
  // ============================================

  deploy: {
    // Deployment scripts
    scripts: "./scripts",
    fixtures: "./test/fixtures"
  },

  // ============================================
  // MOCHA CONFIGURATION
  // ============================================

  mocha: {
    timeout: 100000,
    bail: true,
    retries: 2,
    reporter: "spec"
  },

  // ============================================
  // PATH CONFIGURATION
  // ============================================

  paths: {
    artifacts: "./artifacts",
    cache: "./cache",
    deploy: "./deploy",
    deployments: "./deployments",
    imports: "./imports",
    sources: "./contracts",
    tests: "./test",
    flattened: "./flattened"
  },

  // ============================================
  // EXTERNAL DEPENDENCIES
  // ============================================

  external: {
    contracts: [
      {
        artifacts: "node_modules/@openzeppelin/contracts"
      }
    ],
    deployments: {
      hardhat: ["./node_modules/@openzeppelin/contracts/deployments/hardhat"],
      mainnet: ["./node_modules/@openzeppelin/contracts/deployments/mainnet"]
    }
  }
};
