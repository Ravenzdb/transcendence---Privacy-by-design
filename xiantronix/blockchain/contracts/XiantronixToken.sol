// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Snapshot.sol";

/**
 * @title Xiantronix Token (XTC)
 * @dev The native utility token for the Xiantronix ecosystem
 * @notice Features:
 * - Deflationary mechanism (10% of platform revenue burned)
 * - Staking rewards (5% APY)
 * - Governance capabilities
 * - Snapshots for airdrops and rewards
 */
contract XiantronixToken is ERC20, Ownable, ERC20Burnable, ERC20Snapshot {
    uint256 private constant INITIAL_SUPPLY = 1_000_000_000 * (10 ** 18); // 1 billion XTC
    uint256 private constant BURN_PERCENTAGE = 10; // 10% of revenue burned
    uint256 private constant STAKING_REWARD = 5; // 5% APY
    
    // Platform revenue tracking
    uint256 public platformRevenue; // Total platform revenue in USD (scaled by 1e18)
    uint256 public totalBurned; // Total XTC burned
    
    // Staking state
    uint256 public totalStaked;
    mapping(address => uint256) private _stakedBalances;
    mapping(address => uint256) private _stakingStartTimes;
    
    // Rewards distribution
    address public rewardsWallet;
    uint256 public lastDistributionTime;
    
    // Governance
    mapping(address => uint256) public votes;
    mapping(uint256 => Proposal) public proposals;
    uint256 public proposalCount;
    
    // Events
    event TokensBurned(address indexed burner, uint256 amount);
    event Staked(address indexed user, uint256 amount);
    event Unstaked(address indexed user, uint256 amount);
    event RewardDistributed(uint256 amount);
    event ProposalCreated(uint256 indexed proposalId, string title, address indexed creator);
    event Voted(uint256 indexed proposalId, address indexed voter, uint256 amount);
    
    // Structs
    struct Proposal {
        address creator;
        string title;
        string description;
        uint256 voteEnd;
        uint256 voteCount;
        bool executed;
    }

    constructor(
        address initialOwner,
        address _rewardsWallet
    ) ERC20("Xiantronix Coin", "XTC") {
        _mint(initialOwner, INITIAL_SUPPLY);
        rewardsWallet = _rewardsWallet;
        lastDistributionTime = block.timestamp;
        
        // Transfer ownership
        _transferOwnership(initialOwner);
    }

    // ============================================
    // DEFLACTIONARY MECHANISM
    // ============================================
    
    /**
     * @dev Burn tokens from platform revenue
     * @param amountUSD Platform revenue in USD (scaled by 1e18)
     */
    function burnFromRevenue(uint256 amountUSD) external onlyOwner {
        // Calculate XTC amount to burn (10% of revenue)
        // Using a fixed price of $0.10 per XTC for calculation
        uint256 xtcAmount = (amountUSD * BURN_PERCENTAGE) / (100 * 10_000_000_000); // 0.10 USD per XTC
        
        // Burn the tokens
        _burn(address(this), xtcAmount);
        totalBurned += xtcAmount;
        platformRevenue += amountUSD;
        
        emit TokensBurned(address(this), xtcAmount);
    }

    /**
     * @dev Burn tokens directly
     * @param amount Amount of XTC to burn
     */
    function burn(uint256 amount) public override {
        super.burn(amount);
        totalBurned += amount;
        emit TokensBurned(msg.sender, amount);
    }

    // ============================================
    // STAKING
    // ============================================
    
    /**
     * @dev Stake XTC tokens
     * @param amount Amount of XTC to stake
     */
    function stake(uint256 amount) external {
        require(amount > 0, "Cannot stake 0");
        require(balanceOf(msg.sender) >= amount, "Insufficient balance");
        
        // Transfer tokens to contract
        _transfer(msg.sender, address(this), amount);
        
        // Update staking state
        _stakedBalances[msg.sender] += amount;
        totalStaked += amount;
        
        // Set staking start time if this is first stake
        if (_stakingStartTimes[msg.sender] == 0) {
            _stakingStartTimes[msg.sender] = block.timestamp;
        }
        
        emit Staked(msg.sender, amount);
    }

    /**
     * @dev Unstake XTC tokens
     * @param amount Amount of XTC to unstake
     */
    function unstake(uint256 amount) external {
        require(amount > 0, "Cannot unstake 0");
        require(_stakedBalances[msg.sender] >= amount, "Insufficient staked balance");
        
        // Update staking state
        _stakedBalances[msg.sender] -= amount;
        totalStaked -= amount;
        
        // Transfer tokens back to user
        _transfer(address(this), msg.sender, amount);
        
        emit Unstaked(msg.sender, amount);
    }

    /**
     * @dev Claim staking rewards
     */
    function claimRewards() external {
        uint256 stakedAmount = _stakedBalances[msg.sender];
        require(stakedAmount > 0, "No staked tokens");
        
        uint256 timeStaked = block.timestamp - _stakingStartTimes[msg.sender];
        require(timeStaked > 0, "No time staked");
        
        // Calculate reward: reward = principal * (1 + r)^t - principal
        // r = annual rate (5% = 0.05)
        // t = time in years
        uint256 reward = this.calculateReward(stakedAmount, timeStaked);
        
        if (reward > 0) {
            // Transfer reward from rewards wallet
            require(balanceOf(rewardsWallet) >= reward, "Insufficient rewards");
            _transfer(rewardsWallet, msg.sender, reward);
            
            // Reset staking start time
            _stakingStartTimes[msg.sender] = block.timestamp;
        }
        
        return reward;
    }

    /**
     * @dev Calculate staking reward
     * @param principal Staked amount
     * @param durationStaked Time staked in seconds
     */
    function calculateReward(uint256 principal, uint256 durationStaked) internal view returns (uint256) {
        // Convert duration to years
        uint256 durationYears = durationStaked * 1e18 / 31536000; // 31536000 = seconds in a year
        
        // Calculate compound interest: reward = principal * ((1 + r)^t - 1)
        // Using fixed-point arithmetic with 1e18 precision
        uint256 rate = STAKING_REWARD * 1e16; // 5% = 0.05 * 1e18
        
        // Simplified calculation (linear approximation for demo)
        // In production, use proper compound interest formula
        uint256 reward = (principal * rate * durationYears) / (1e18 * 1e18);
        
        return reward;
    }

    /**
     * @dev Get staked balance for a user
     * @param user Address of user
     */
    function stakedBalance(address user) external view returns (uint256) {
        return _stakedBalances[user];
    }

    /**
     * @dev Get staking start time for a user
     * @param user Address of user
     */
    function stakingStartTime(address user) external view returns (uint256) {
        return _stakingStartTimes[user];
    }

    // ============================================
    // REWARDS DISTRIBUTION
    // ============================================
    
    /**
     * @dev Distribute rewards to stakers
     * @notice Called periodically by owner to distribute platform revenue as rewards
     */
    function distributeRewards() external onlyOwner {
        uint256 timeSinceLastDistribution = block.timestamp - lastDistributionTime;
        require(timeSinceLastDistribution >= 86400, "Can only distribute once per day"); // 24 hours
        
        // Calculate total rewards to distribute (90% of platform revenue)
        // 10% is burned, 90% goes to stakers
        uint256 rewardsAmount = (platformRevenue * 90) / (100 * 10_000_000_000); // 0.10 USD per XTC
        
        if (rewardsAmount > 0 && totalStaked > 0) {
            // Transfer rewards to this contract
            require(balanceOf(rewardsWallet) >= rewardsAmount, "Insufficient rewards");
            _transfer(rewardsWallet, address(this), rewardsAmount);
            
            // Update last distribution time
            lastDistributionTime = block.timestamp;
            
            emit RewardDistributed(rewardsAmount);
        }
    }

    // ============================================
    // GOVERNANCE
    // ============================================
    
    /**
     * @dev Create a new proposal
     * @param title Proposal title
     * @param description Proposal description
     * @param duration Voting duration in seconds
     */
    function createProposal(
        string memory title,
        string memory description,
        uint256 duration
    ) external {
        require(balanceOf(msg.sender) > 0, "Must hold XTC to create proposal");
        
        proposalCount++;
        
        proposals[proposalCount] = Proposal({
            creator: msg.sender,
            title: title,
            description: description,
            voteEnd: block.timestamp + duration,
            voteCount: 0,
            executed: false
        });
        
        emit ProposalCreated(proposalCount, title, msg.sender);
    }

    /**
     * @dev Vote on a proposal
     * @param proposalId ID of the proposal
     * @param amount Amount of XTC to vote with
     */
    function vote(uint256 proposalId, uint256 amount) external {
        Proposal storage proposal = proposals[proposalId];
        require(block.timestamp <= proposal.voteEnd, "Voting period ended");
        require(!proposal.executed, "Proposal already executed");
        require(balanceOf(msg.sender) >= amount, "Insufficient balance");
        
        // Lock tokens during voting
        _transfer(msg.sender, address(this), amount);
        
        // Record vote
        votes[proposalId] += amount;
        proposal.voteCount += amount;
        
        emit Voted(proposalId, msg.sender, amount);
    }

    /**
     * @dev Execute a proposal if it passed
     * @param proposalId ID of the proposal
     */
    function executeProposal(uint256 proposalId) external {
        Proposal storage proposal = proposals[proposalId];
        require(block.timestamp > proposal.voteEnd, "Voting period not ended");
        require(!proposal.executed, "Proposal already executed");
        
        // Check if proposal passed (simple majority for demo)
        uint256 totalVotes = votes[proposalId];
        require(totalVotes > 0, "No votes");
        
        // In a real implementation, you would have specific logic for what the proposal does
        proposal.executed = true;
        
        // Return locked tokens to voters
        // (In a real implementation, this would be handled differently)
    }

    // ============================================
    // SNAPSHOTS
    // ============================================
    
    /**
     * @dev Take a snapshot for airdrops or rewards distribution
     */
    function takeSnapshot() external onlyOwner {
        _snapshot();
    }

    /**
     * @dev Get balance at a specific block number (for airdrops)
     * @param account Address to check
     * @param snapshotId Snapshot ID
     */
    function balanceOfAt(
        address account,
        uint256 snapshotId
    ) public view returns (uint256) {
        return _balanceOfAt(account, snapshotId);
    }

    // ============================================
    // UTILITY FUNCTIONS
    // ============================================
    
    /**
     * @dev Get total supply
     */
    function getTotalSupply() external view returns (uint256) {
        return totalSupply();
    }

    /**
     * @dev Get circulating supply (total supply - staked - burned)
     */
    function getCirculatingSupply() external view returns (uint256) {
        return totalSupply() - totalStaked - totalBurned;
    }

    /**
     * @dev Get platform statistics
     */
    function getPlatformStats() external view returns (
        uint256 totalSupply,
        uint256 circulatingSupply,
        uint256 totalStaked,
        uint256 totalBurned,
        uint256 platformRevenue
    ) {
        return (
            totalSupply(),
            totalSupply() - totalStaked - totalBurned,
            totalStaked,
            totalBurned,
            platformRevenue
        );
    }

    // ============================================
    // OWNER FUNCTIONS
    // ============================================
    
    /**
     * @dev Update rewards wallet
     * @param newWallet New rewards wallet address
     */
    function setRewardsWallet(address newWallet) external onlyOwner {
        rewardsWallet = newWallet;
    }

    /**
     * @dev Withdraw tokens from contract (for emergencies)
     * @param amount Amount to withdraw
     */
    function withdrawTokens(uint256 amount) external onlyOwner {
        _transfer(address(this), owner(), amount);
    }
}
