// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

/**
 * @title Xiantronix Staking Pool
 * @dev Staking pool for XTC token with compound rewards
 * @notice Features:
 * - Flexible staking periods (30, 90, 180, 365 days)
 * - Compound interest rewards
 * - Early withdrawal with penalty
 * - Emergency withdrawal (owner only)
 */
contract StakingPool is Ownable, ReentrancyGuard {
    // XTC Token contract
    IERC20 public xtcToken;
    
    // Staking parameters
    uint256 public constant MIN_STAKE_AMOUNT = 100 * (10 ** 18); // 100 XTC
    uint256 public constant MAX_STAKE_AMOUNT = 1_000_000 * (10 ** 18); // 1M XTC
    
    // Reward rates (APY) for different lock periods
    uint256 public constant REWARD_RATE_30_DAYS = 5 * 1e16; // 5%
    uint256 public constant REWARD_RATE_90_DAYS = 8 * 1e16; // 8%
    uint256 public constant REWARD_RATE_180_DAYS = 12 * 1e16; // 12%
    uint256 public constant REWARD_RATE_365_DAYS = 15 * 1e16; // 15%
    
    // Early withdrawal penalty (20%)
    uint256 public constant EARLY_WITHDRAWAL_PENALTY = 20 * 1e16; // 20%
    
    // Platform fee (5% of rewards)
    uint256 public constant PLATFORM_FEE = 5 * 1e16; // 5%
    
    // Platform fee wallet
    address public platformFeeWallet;
    
    // Total staked
    uint256 public totalStaked;
    
    // Total rewards distributed
    uint256 public totalRewardsDistributed;
    
    // Staking pools by lock period
    enum LockPeriod { THIRTY_DAYS, NINETY_DAYS, ONE_HUNDRED_EIGHTY_DAYS, THREE_HUNDRED_SIXTY_FIVE_DAYS }
    
    // Structs
    struct Stake {
        uint256 amount;
        uint256 startTime;
        LockPeriod lockPeriod;
        uint256 rewardDebt; // Rewards already paid out
    }
    
    struct RewardMultiplier {
        uint256 multiplier;
        uint256 lastUpdateTime;
        uint256 periodFinish;
    }
    
    // Mappings
    mapping(address => Stake[]) private _userStakes;
    mapping(address => uint256) private _userStakedAmounts;
    mapping(LockPeriod => RewardMultiplier) private _rewardMultipliers;
    mapping(LockPeriod => uint256) private _totalStakedPerPeriod;
    mapping(LockPeriod => uint256) private _lastRewardUpdateTimes;
    
    // Events
    event Staked(
        address indexed user,
        uint256 amount,
        LockPeriod lockPeriod,
        uint256 lockTime
    );
    event Unstaked(
        address indexed user,
        uint256 amount,
        LockPeriod lockPeriod
    );
    event RewardPaid(
        address indexed user,
        uint256 amount,
        LockPeriod lockPeriod
    );
    event EmergencyWithdrawal(
        address indexed user,
        uint256 amount,
        uint256 penalty
    );

    constructor(
        address _xtcToken,
        address _platformFeeWallet
    ) {
        xtcToken = IERC20(_xtcToken);
        platformFeeWallet = _platformFeeWallet;
        
        // Initialize reward multipliers
        _rewardMultipliers[LockPeriod.THIRTY_DAYS] = RewardMultiplier({
            multiplier: 1e18,
            lastUpdateTime: block.timestamp,
            periodFinish: block.timestamp + 30 days
        });
        _rewardMultipliers[LockPeriod.NINETY_DAYS] = RewardMultiplier({
            multiplier: 1e18,
            lastUpdateTime: block.timestamp,
            periodFinish: block.timestamp + 90 days
        });
        _rewardMultipliers[LockPeriod.ONE_HUNDRED_EIGHTY_DAYS] = RewardMultiplier({
            multiplier: 1e18,
            lastUpdateTime: block.timestamp,
            periodFinish: block.timestamp + 180 days
        });
        _rewardMultipliers[LockPeriod.THREE_HUNDRED_SIXTY_FIVE_DAYS] = RewardMultiplier({
            multiplier: 1e18,
            lastUpdateTime: block.timestamp,
            periodFinish: block.timestamp + 365 days
        });
    }

    // ============================================
    // STAKING FUNCTIONS
    // ============================================
    
    /**
     * @dev Stake XTC tokens
     * @param amount Amount of XTC to stake
     * @param lockPeriod Lock period (0=30, 1=90, 2=180, 3=365 days)
     */
    function stake(
        uint256 amount,
        LockPeriod lockPeriod
    ) external nonReentrant updateReward(msg.sender, lockPeriod) {
        require(amount >= MIN_STAKE_AMOUNT, "Amount too small");
        require(amount <= MAX_STAKE_AMOUNT, "Amount too large");
        require(xtcToken.balanceOf(msg.sender) >= amount, "Insufficient balance");
        
        // Transfer tokens to contract
        xtcToken.transferFrom(msg.sender, address(this), amount);
        
        // Create new stake
        Stake memory newStake = Stake({
            amount: amount,
            startTime: block.timestamp,
            lockPeriod: lockPeriod,
            rewardDebt: 0
        });
        
        // Add stake to user's stakes
        _userStakes[msg.sender].push(newStake);
        _userStakedAmounts[msg.sender] += amount;
        
        // Update total staked
        totalStaked += amount;
        _totalStakedPerPeriod[lockPeriod] += amount;
        
        emit Staked(msg.sender, amount, lockPeriod, block.timestamp);
    }

    /**
     * @dev Unstake XTC tokens after lock period
     * @param stakeIndex Index of the stake in user's stakes array
     * @param lockPeriod Lock period of the stake
     */
    function unstake(
        uint256 stakeIndex,
        LockPeriod lockPeriod
    ) external nonReentrant updateReward(msg.sender, lockPeriod) {
        Stake storage stake = _userStakes[msg.sender][stakeIndex];
        
        require(stake.lockPeriod == lockPeriod, "Incorrect lock period");
        require(block.timestamp >= stake.startTime + getLockDuration(lockPeriod), "Lock period not ended");
        
        uint256 amount = stake.amount;
        uint256 reward = calculateReward(stake, lockPeriod);
        
        // Update stake to prevent double claiming
        stake.amount = 0;
        
        // Update totals
        _userStakedAmounts[msg.sender] -= amount;
        totalStaked -= amount;
        _totalStakedPerPeriod[lockPeriod] -= amount;
        
        // Transfer principal and rewards
        uint256 totalToTransfer = amount + reward;
        xtcToken.transfer(msg.sender, totalToTransfer);
        
        emit Unstaked(msg.sender, amount, lockPeriod);
        
        if (reward > 0) {
            emit RewardPaid(msg.sender, reward, lockPeriod);
        }
    }

    /**
     * @dev Emergency withdrawal with penalty
     * @param stakeIndex Index of the stake in user's stakes array
     * @param lockPeriod Lock period of the stake
     */
    function emergencyWithdrawal(
        uint256 stakeIndex,
        LockPeriod lockPeriod
    ) external nonReentrant {
        Stake storage stake = _userStakes[msg.sender][stakeIndex];
        
        require(stake.lockPeriod == lockPeriod, "Incorrect lock period");
        require(block.timestamp < stake.startTime + getLockDuration(lockPeriod), "Lock period ended, use unstake");
        
        uint256 amount = stake.amount;
        uint256 penalty = (amount * EARLY_WITHDRAWAL_PENALTY) / 1e18;
        uint256 amountAfterPenalty = amount - penalty;
        
        // Update stake to prevent double claiming
        stake.amount = 0;
        
        // Update totals
        _userStakedAmounts[msg.sender] -= amount;
        totalStaked -= amount;
        _totalStakedPerPeriod[lockPeriod] -= amount;
        
        // Transfer remaining amount (after penalty)
        xtcToken.transfer(msg.sender, amountAfterPenalty);
        
        // Transfer penalty to platform
        xtcToken.transfer(platformFeeWallet, penalty);
        
        emit EmergencyWithdrawal(msg.sender, amountAfterPenalty, penalty);
    }

    /**
     * @dev Claim rewards without unstaking
     * @param lockPeriod Lock period to claim rewards for
     */
    function claimRewards(LockPeriod lockPeriod) external nonReentrant updateReward(msg.sender, lockPeriod) {
        uint256 reward = calculateUserReward(msg.sender, lockPeriod);
        
        if (reward > 0) {
            // Transfer reward
            xtcToken.transfer(msg.sender, reward);
            emit RewardPaid(msg.sender, reward, lockPeriod);
        }
    }

    /**
     * @dev Claim rewards for all lock periods
     */
    function claimAllRewards() external nonReentrant {
        uint256 totalReward = 0;
        
        for (uint256 i = 0; i < 4; i++) {
            LockPeriod lockPeriod = LockPeriod(i);
            uint256 reward = calculateUserReward(msg.sender, lockPeriod);
            totalReward += reward;
        }
        
        if (totalReward > 0) {
            xtcToken.transfer(msg.sender, totalReward);
        }
    }

    // ============================================
    // REWARD CALCULATION
    // ============================================
    
    /**
     * @dev Calculate reward for a specific stake
     * @param stake Stake data
     * @param lockPeriod Lock period
     */
    function calculateReward(Stake memory stake, LockPeriod lockPeriod) internal view returns (uint256) {
        uint256 timeStaked = block.timestamp - stake.startTime;
        uint256 lockDuration = getLockDuration(lockPeriod);
        
        if (timeStaked >= lockDuration) {
            timeStaked = lockDuration;
        }
        
        // Get reward rate for this lock period
        uint256 rewardRate = getRewardRate(lockPeriod);
        
        // Calculate reward: reward = principal * rate * time / totalTime
        uint256 reward = (stake.amount * rewardRate * timeStaked) / 
                       (1e18 * lockDuration);
        
        return reward;
    }

    /**
     * @dev Calculate total reward for a user for a specific lock period
     * @param user Address of user
     * @param lockPeriod Lock period
     */
    function calculateUserReward(address user, LockPeriod lockPeriod) internal view returns (uint256) {
        uint256 totalReward = 0;
        
        for (uint256 i = 0; i < _userStakes[user].length; i++) {
            Stake memory stake = _userStakes[user][i];
            
            if (stake.lockPeriod == lockPeriod && stake.amount > 0) {
                totalReward += calculateReward(stake, lockPeriod);
            }
        }
        
        return totalReward;
    }

    /**
     * @dev Update rewards for a user
     * @param user Address of user
     * @param lockPeriod Lock period
     */
    modifier updateReward(address user, LockPeriod lockPeriod) {
        RewardMultiplier storage rewardMultiplier = _rewardMultipliers[lockPeriod];
        
        if (block.timestamp > rewardMultiplier.lastUpdateTime) {
            uint256 timeSinceLastUpdate = block.timestamp - rewardMultiplier.lastUpdateTime;
            
            // Calculate new multiplier
            uint256 rewardRate = getRewardRate(lockPeriod);
            uint256 newMultiplier = rewardMultiplier.multiplier +
                                  (rewardRate * timeSinceLastUpdate) / (365 days * 1e18);
            
            rewardMultiplier.multiplier = newMultiplier;
            rewardMultiplier.lastUpdateTime = block.timestamp;
        }
        
        _;
    }

    /**
     * @dev Get reward rate for a lock period
     * @param lockPeriod Lock period
     */
    function getRewardRate(LockPeriod lockPeriod) internal pure returns (uint256) {
        switch (lockPeriod) {
            case LockPeriod.THIRTY_DAYS:
                return REWARD_RATE_30_DAYS;
            case LockPeriod.NINETY_DAYS:
                return REWARD_RATE_90_DAYS;
            case LockPeriod.ONE_HUNDRED_EIGHTY_DAYS:
                return REWARD_RATE_180_DAYS;
            case LockPeriod.THREE_HUNDRED_SIXTY_FIVE_DAYS:
                return REWARD_RATE_365_DAYS;
            default:
                return 0;
        }
    }

    /**
     * @dev Get lock duration for a lock period
     * @param lockPeriod Lock period
     */
    function getLockDuration(LockPeriod lockPeriod) internal pure returns (uint256) {
        switch (lockPeriod) {
            case LockPeriod.THIRTY_DAYS:
                return 30 days;
            case LockPeriod.NINETY_DAYS:
                return 90 days;
            case LockPeriod.ONE_HUNDRED_EIGHTY_DAYS:
                return 180 days;
            case LockPeriod.THREE_HUNDRED_SIXTY_FIVE_DAYS:
                return 365 days;
            default:
                return 0;
        }
    }

    // ============================================
    // VIEW FUNCTIONS
    // ============================================
    
    /**
     * @dev Get user's stakes
     * @param user Address of user
     */
    function getUserStakes(address user) external view returns (Stake[] memory) {
        return _userStakes[user];
    }

    /**
     * @dev Get user's total staked amount
     * @param user Address of user
     */
    function getUserStakedAmount(address user) external view returns (uint256) {
        return _userStakedAmounts[user];
    }

    /**
     * @dev Get total staked per period
     * @param lockPeriod Lock period
     */
    function getTotalStakedPerPeriod(LockPeriod lockPeriod) external view returns (uint256) {
        return _totalStakedPerPeriod[lockPeriod];
    }

    /**
     * @dev Get pending reward for a user
     * @param user Address of user
     * @param lockPeriod Lock period
     */
    function getPendingReward(address user, LockPeriod lockPeriod) external view returns (uint256) {
        return calculateUserReward(user, lockPeriod);
    }

    /**
     * @dev Get total pending rewards for a user
     * @param user Address of user
     */
    function getTotalPendingRewards(address user) external view returns (uint256) {
        uint256 total = 0;
        
        for (uint256 i = 0; i < 4; i++) {
            LockPeriod lockPeriod = LockPeriod(i);
            total += calculateUserReward(user, lockPeriod);
        }
        
        return total;
    }

    /**
     * @dev Get stake info
     * @param user Address of user
     * @param stakeIndex Index of stake
     */
    function getStakeInfo(address user, uint256 stakeIndex) external view returns (
        uint256 amount,
        uint256 startTime,
        LockPeriod lockPeriod,
        uint256 rewardDebt,
        uint256 lockEndTime
    ) {
        Stake memory stake = _userStakes[user][stakeIndex];
        return (
            stake.amount,
            stake.startTime,
            stake.lockPeriod,
            stake.rewardDebt,
            stake.startTime + getLockDuration(stake.lockPeriod)
        );
    }

    // ============================================
    // OWNER FUNCTIONS
    // ============================================
    
    /**
     * @dev Update platform fee wallet
     * @param newWallet New platform fee wallet address
     */
    function setPlatformFeeWallet(address newWallet) external onlyOwner {
        platformFeeWallet = newWallet;
    }

    /**
     * @dev Update XTC token address
     * @param newToken New XTC token address
     */
    function setXtcToken(address newToken) external onlyOwner {
        xtcToken = IERC20(newToken);
    }

    /**
     * @dev Withdraw platform fees
     * @param amount Amount to withdraw
     */
    function withdrawPlatformFees(uint256 amount) external onlyOwner {
        require(xtcToken.balanceOf(address(this)) >= amount, "Insufficient balance");
        xtcToken.transfer(platformFeeWallet, amount);
    }

    /**
     * @dev Emergency withdrawal for all users (owner only)
     * @param lockPeriod Lock period
     */
    function emergencyWithdrawalAll(LockPeriod lockPeriod) external onlyOwner {
        uint256 totalStakedInPeriod = _totalStakedPerPeriod[lockPeriod];
        
        if (totalStakedInPeriod > 0) {
            // Calculate penalty (20%)
            uint256 totalPenalty = (totalStakedInPeriod * EARLY_WITHDRAWAL_PENALTY) / 1e18;
            uint256 totalToTransfer = totalStakedInPeriod - totalPenalty;
            
            // Transfer to platform wallet
            xtcToken.transfer(platformFeeWallet, totalToTransfer);
            
            // Update totals
            totalStaked -= totalStakedInPeriod;
            _totalStakedPerPeriod[lockPeriod] = 0;
            
            // Reset user stakes (in a real implementation, you'd need to track this per user)
            // For simplicity, we're just resetting the totals
        }
    }

    // ============================================
    // UTILITY FUNCTIONS
    // ============================================
    
    /**
     * @dev Get pool statistics
     */
    function getPoolStats() external view returns (
        uint256 totalStaked,
        uint256 totalRewardsDistributed,
        uint256 staked30Days,
        uint256 staked90Days,
        uint256 staked180Days,
        uint256 staked365Days
    ) {
        return (
            totalStaked,
            totalRewardsDistributed,
            _totalStakedPerPeriod[LockPeriod.THIRTY_DAYS],
            _totalStakedPerPeriod[LockPeriod.NINETY_DAYS],
            _totalStakedPerPeriod[LockPeriod.ONE_HUNDRED_EIGHTY_DAYS],
            _totalStakedPerPeriod[LockPeriod.THREE_HUNDRED_SIXTY_FIVE_DAYS]
        );
    }
}
