/**
 * Xiantronix Earn While You Browse System
 * Core functionality for user rewards and earnings
 */

const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const BigNumber = require('bignumber.js');

// ============================================
// EARN SYSTEM CONFIGURATION
// ============================================
const EARN_CONFIG = {
  // Ad Revenue Sharing
  AD_REVENUE: {
    USER_SHARE: 0.70, // 70% to user
    PLATFORM_SHARE: 0.30, // 30% to platform
    RATE_PER_AD: 0.10, // $0.10 per ad view
    MIN_AD_DURATION: 5 // Minimum seconds to count as view
  },
  
  // Search & Earn
  SEARCH: {
    RATE_PER_SEARCH: 0.05, // $0.05 per search
    SPONSORED_RATE: 0.15, // $0.15 for sponsored results
    DAILY_SEARCH_LIMIT: 100 // Max searches per day for rewards
  },
  
  // Privacy Rewards
  PRIVACY: {
    RATE_PER_TRACKER: 0.01, // $0.01 per blocked tracker
    BONUS_MULTIPLIER: 1.5, // 1.5x for blocking 100+ trackers/day
    DAILY_TRACKER_LIMIT: 500 // Max trackers per day for rewards
  },
  
  // Staking Rewards
  STAKING: {
    APY: 0.05, // 5% APY
    COMPOUND_FREQUENCY: 'daily' // Daily compounding
  },
  
  // Referral System
  REFERRAL: {
    USER_BONUS: 100, // $100 to user
    REFERRER_BONUS: 100, // $100 to referrer
    TIER_2_BONUS: 20, // $20 for 2nd level referrals
    TIER_3_BONUS: 10 // $10 for 3rd level referrals
  },
  
  // Token Rewards
  TOKEN: {
    AIRDROP_AMOUNT: 100, // 100 XTC for tasks
    STAKING_REWARD: 5 // 5% APY in XTC
  }
};

// ============================================
// USER BALANCE MANAGER
// ============================================
class UserBalanceManager {
  constructor() {
    this.balances = new Map(); // userId -> { usd: number, xtc: number, lastUpdate: Date }
    this.transactions = new Map(); // userId -> [Transaction]
    this.stakedBalances = new Map(); // userId -> { amount: number, stakedAt: Date }
  }

  // Initialize a new user balance
  async initializeUser(userId) {
    if (!this.balances.has(userId)) {
      this.balances.set(userId, {
        usd: 0,
        xtc: 0,
        lastUpdate: new Date(),
        totalEarned: 0,
        totalWithdrawn: 0
      });
      
      this.transactions.set(userId, []);
      this.stakedBalances.set(userId, { amount: 0, stakedAt: null });
    }
  }

  // Credit user with USD
  async creditUSD(userId, amount, source, metadata = {}) {
    await this.initializeUser(userId);
    
    const userBalance = this.balances.get(userId);
    userBalance.usd += amount;
    userBalance.totalEarned += amount;
    userBalance.lastUpdate = new Date();

    // Create transaction record
    const transaction = {
      id: uuidv4(),
      userId,
      type: 'credit',
      currency: 'USD',
      amount,
      source,
      metadata,
      timestamp: new Date(),
      status: 'completed'
    };

    this.transactions.get(userId).push(transaction);

    return transaction;
  }

  // Credit user with XTC
  async creditXTC(userId, amount, source, metadata = {}) {
    await this.initializeUser(userId);
    
    const userBalance = this.balances.get(userId);
    userBalance.xtc += amount;
    userBalance.lastUpdate = new Date();

    // Create transaction record
    const transaction = {
      id: uuidv4(),
      userId,
      type: 'credit',
      currency: 'XTC',
      amount,
      source,
      metadata,
      timestamp: new Date(),
      status: 'completed'
    };

    this.transactions.get(userId).push(transaction);

    return transaction;
  }

  // Debit user (for withdrawals, purchases, etc.)
  async debitUSD(userId, amount, destination, metadata = {}) {
    await this.initializeUser(userId);
    
    const userBalance = this.balances.get(userId);
    
    if (userBalance.usd < amount) {
      throw new Error('Insufficient USD balance');
    }

    userBalance.usd -= amount;
    userBalance.totalWithdrawn += amount;
    userBalance.lastUpdate = new Date();

    // Create transaction record
    const transaction = {
      id: uuidv4(),
      userId,
      type: 'debit',
      currency: 'USD',
      amount,
      destination,
      metadata,
      timestamp: new Date(),
      status: 'completed'
    };

    this.transactions.get(userId).push(transaction);

    return transaction;
  }

  // Get user balance
  getBalance(userId) {
    const balance = this.balances.get(userId) || {
      usd: 0,
      xtc: 0,
      lastUpdate: new Date(),
      totalEarned: 0,
      totalWithdrawn: 0
    };
    
    return { ...balance };
  }

  // Get transaction history
  getTransactionHistory(userId, limit = 50) {
    const transactions = this.transactions.get(userId) || [];
    return transactions
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
  }

  // Stake XTC
  async stakeXTC(userId, amount) {
    await this.initializeUser(userId);
    
    const userBalance = this.balances.get(userId);
    const stakedBalance = this.stakedBalances.get(userId);
    
    if (userBalance.xtc < amount) {
      throw new Error('Insufficient XTC balance');
    }

    // Update balances
    userBalance.xtc -= amount;
    stakedBalance.amount += amount;
    stakedBalance.stakedAt = new Date();

    // Create transaction record
    const transaction = {
      id: uuidv4(),
      userId,
      type: 'stake',
      currency: 'XTC',
      amount,
      source: 'staking',
      metadata: { stakedAt: new Date() },
      timestamp: new Date(),
      status: 'completed'
    };

    this.transactions.get(userId).push(transaction);

    return transaction;
  }

  // Unstake XTC
  async unstakeXTC(userId, amount) {
    await this.initializeUser(userId);
    
    const stakedBalance = this.stakedBalances.get(userId);
    
    if (stakedBalance.amount < amount) {
      throw new Error('Insufficient staked balance');
    }

    // Update balances
    stakedBalance.amount -= amount;
    const userBalance = this.balances.get(userId);
    userBalance.xtc += amount;

    // Create transaction record
    const transaction = {
      id: uuidv4(),
      userId,
      type: 'unstake',
      currency: 'XTC',
      amount,
      destination: 'wallet',
      metadata: { unstakedAt: new Date() },
      timestamp: new Date(),
      status: 'completed'
    };

    this.transactions.get(userId).push(transaction);

    return transaction;
  }

  // Calculate staking rewards
  async calculateStakingRewards(userId) {
    const stakedBalance = this.stakedBalances.get(userId);
    
    if (!stakedBalance.amount || !stakedBalance.stakedAt) {
      return 0;
    }

    const now = new Date();
    const stakedDurationDays = (now - stakedBalance.stakedAt) / (1000 * 60 * 60 * 24);
    
    // Daily compounding: reward = principal * (1 + r/n)^(n*t)
    // r = annual rate, n = compounding periods per year, t = time in years
    const principal = stakedBalance.amount;
    const annualRate = EARN_CONFIG.STAKING.APY;
    const compoundingPeriods = 365; // Daily
    const timeInYears = stakedDurationDays / 365;
    
    const reward = principal * Math.pow(
      1 + annualRate / compoundingPeriods,
      compoundingPeriods * timeInYears
    ) - principal;

    return reward;
  }

  // Claim staking rewards
  async claimStakingRewards(userId) {
    const reward = await this.calculateStakingRewards(userId);
    
    if (reward <= 0) {
      return { claimed: false, amount: 0, message: 'No rewards to claim' };
    }

    // Credit the reward
    await this.creditXTC(userId, reward, 'staking_reward', {
      period: 'daily',
      calculatedAt: new Date()
    });

    // Reset staking start date for next period
    const stakedBalance = this.stakedBalances.get(userId);
    stakedBalance.stakedAt = new Date();

    return { claimed: true, amount: reward, message: 'Staking rewards claimed' };
  }
}

// ============================================
// AD REVENUE SYSTEM
// ============================================
class AdRevenueSystem {
  constructor(balanceManager) {
    this.balanceManager = balanceManager;
    this.adImpressions = new Map(); // userId -> [AdImpression]
    this.adPool = []; // Available ads to display
    this.platformBalance = 0; // Platform's share of ad revenue
  }

  // Add an ad to the pool
  addAdToPool(ad) {
    this.adPool.push({
      id: uuidv4(),
      ...ad,
      impressions: 0,
      clicks: 0,
      addedAt: new Date()
    });
  }

  // Get a random ad from the pool
  getRandomAd() {
    if (this.adPool.length === 0) return null;
    
    // Weighted random selection based on remaining impressions
    const totalWeight = this.adPool.reduce((sum, ad) => sum + (ad.maxImpressions || 1000) - ad.impressions, 0);
    let random = Math.random() * totalWeight;
    
    for (const ad of this.adPool) {
      const weight = (ad.maxImpressions || 1000) - ad.impressions;
      if (random < weight) {
        return ad;
      }
      random -= weight;
    }
    
    return this.adPool[0];
  }

  // Record an ad impression
  async recordAdImpression(userId, adId, duration) {
    const ad = this.adPool.find(a => a.id === adId);
    if (!ad) return false;

    // Only count if duration meets minimum
    if (duration < EARN_CONFIG.AD_REVENUE.MIN_AD_DURATION) {
      return false;
    }

    ad.impressions++;

    // Record impression for user
    if (!this.adImpressions.has(userId)) {
      this.adImpressions.set(userId, []);
    }

    this.adImpressions.get(userId).push({
      adId,
      duration,
      timestamp: new Date(),
      rewarded: false
    });

    // Credit user (will be processed in batch)
    return true;
  }

  // Process ad rewards in batch (to prevent abuse)
  async processAdRewards() {
    const users = Array.from(this.adImpressions.keys());
    
    for (const userId of users) {
      const impressions = this.adImpressions.get(userId);
      const todayImpressions = impressions.filter(
        imp => new Date(imp.timestamp).toDateString() === new Date().toDateString()
      );

      // Count unique ads viewed today
      const uniqueAdsToday = new Set(todayImpressions.map(imp => imp.adId)).size;
      
      // Credit user for each unique ad (up to a reasonable limit)
      const maxRewardsPerDay = 50; // Prevent abuse
      const adsToReward = Math.min(uniqueAdsToday, maxRewardsPerDay);
      
      for (let i = 0; i < adsToReward; i++) {
        await this.balanceManager.creditUSD(
          userId,
          EARN_CONFIG.AD_REVENUE.RATE_PER_AD * EARN_CONFIG.AD_REVENUE.USER_SHARE,
          'ad_revenue',
          { adId: todayImpressions[i].adId, duration: todayImpressions[i].duration }
        );

        // Mark as rewarded
        todayImpressions[i].rewarded = true;
      }

      // Credit platform
      this.platformBalance += uniqueAdsToday * EARN_CONFIG.AD_REVENUE.RATE_PER_AD * EARN_CONFIG.AD_REVENUE.PLATFORM_SHARE;
    }

    // Clean up old impressions (older than 7 days)
    for (const userId of users) {
      const impressions = this.adImpressions.get(userId);
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      
      this.adImpressions.set(
        userId,
        impressions.filter(imp => imp.timestamp > sevenDaysAgo)
      );
    }

    return { processed: true, users: users.length };
  }

  // Get ad statistics
  getAdStats() {
    return {
      totalAds: this.adPool.length,
      totalImpressions: this.adPool.reduce((sum, ad) => sum + ad.impressions, 0),
      platformBalance: this.platformBalance
    };
  }
}

// ============================================
// SEARCH & EARN SYSTEM
// ============================================
class SearchSystem {
  constructor(balanceManager) {
    this.balanceManager = balanceManager;
    this.searches = new Map(); // userId -> [Search]
    this.sponsoredResults = []; // Sponsored search results
    this.dailySearchCounts = new Map(); // userId -> count
  }

  // Add sponsored result
  addSponsoredResult(result) {
    this.sponsoredResults.push({
      id: uuidv4(),
      ...result,
      impressions: 0,
      clicks: 0
    });
  }

  // Record a search
  async recordSearch(userId, query, resultsClicked = []) {
    await this.balanceManager.initializeUser(userId);

    // Initialize daily count if needed
    const today = new Date().toDateString();
    if (!this.dailySearchCounts.has(userId)) {
      this.dailySearchCounts.set(userId, {});
    }
    
    const userDailyCounts = this.dailySearchCounts.get(userId);
    if (!userDailyCounts[today]) {
      userDailyCounts[today] = 0;
    }

    // Check daily limit
    if (userDailyCounts[today] >= EARN_CONFIG.SEARCH.DAILY_SEARCH_LIMIT) {
      return { rewarded: false, message: 'Daily search limit reached' };
    }

    userDailyCounts[today]++;

    // Record search
    if (!this.searches.has(userId)) {
      this.searches.set(userId, []);
    }

    const search = {
      id: uuidv4(),
      userId,
      query,
      resultsClicked,
      timestamp: new Date(),
      rewarded: false
    };

    this.searches.get(userId).push(search);

    // Check if this search should be rewarded
    let rewardAmount = EARN_CONFIG.SEARCH.RATE_PER_SEARCH;
    
    // Bonus for clicking on sponsored results
    const sponsoredClicks = resultsClicked.filter(id => 
      this.sponsoredResults.some(r => r.id === id)
    ).length;
    
    if (sponsoredClicks > 0) {
      rewardAmount = EARN_CONFIG.SEARCH.SPONSORED_RATE;
      
      // Increment click count for sponsored results
      for (const resultId of resultsClicked) {
        const result = this.sponsoredResults.find(r => r.id === resultId);
        if (result) {
          result.clicks++;
        }
      }
    }

    // Credit user
    await this.balanceManager.creditUSD(
      userId,
      rewardAmount,
      'search_earn',
      { query, sponsoredClicks, rewardAmount }
    );

    search.rewarded = true;

    return { rewarded: true, amount: rewardAmount, message: 'Search rewarded' };
  }

  // Get search statistics
  getSearchStats(userId) {
    const searches = this.searches.get(userId) || [];
    const today = new Date().toDateString();
    const todaySearches = searches.filter(
      s => new Date(s.timestamp).toDateString() === today
    );

    return {
      totalSearches: searches.length,
      todaySearches: todaySearches.length,
      totalEarned: todaySearches.reduce((sum, s) => sum + (s.rewarded ? EARN_CONFIG.SEARCH.RATE_PER_SEARCH : 0), 0)
    };
  }

  // Get trending searches
  getTrendingSearches(limit = 10) {
    const allSearches = Array.from(this.searches.values()).flat();
    const queryCounts = {};
    
    allSearches.forEach(search => {
      const query = search.query.toLowerCase();
      queryCounts[query] = (queryCounts[query] || 0) + 1;
    });

    return Object.entries(queryCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([query, count]) => ({ query, count }));
  }
}

// ============================================
// PRIVACY REWARDS SYSTEM
// ============================================
class PrivacyRewardSystem {
  constructor(balanceManager) {
    this.balanceManager = balanceManager;
    this.blockedTrackers = new Map(); // userId -> [BlockedTracker]
    this.dailyTrackerCounts = new Map(); // userId -> { date: count }
    this.trackerDatabase = new Set(); // Known trackers
  }

  // Load tracker database
  loadTrackerDatabase(trackers) {
    trackers.forEach(tracker => this.trackerDatabase.add(tracker));
  }

  // Check if URL is a tracker
  isTracker(url) {
    return Array.from(this.trackerDatabase).some(tracker => 
      url.includes(tracker)
    );
  }

  // Record a blocked tracker
  async recordBlockedTracker(userId, trackerUrl) {
    await this.balanceManager.initializeUser(userId);

    const today = new Date().toDateString();
    
    // Initialize daily count
    if (!this.dailyTrackerCounts.has(userId)) {
      this.dailyTrackerCounts.set(userId, {});
    }
    
    const userDailyCounts = this.dailyTrackerCounts.get(userId);
    if (!userDailyCounts[today]) {
      userDailyCounts[today] = 0;
    }

    // Check daily limit
    if (userDailyCounts[today] >= EARN_CONFIG.PRIVACY.DAILY_TRACKER_LIMIT) {
      return { rewarded: false, message: 'Daily tracker limit reached' };
    }

    userDailyCounts[today]++;

    // Record blocked tracker
    if (!this.blockedTrackers.has(userId)) {
      this.blockedTrackers.set(userId, []);
    }

    const blockedTracker = {
      id: uuidv4(),
      userId,
      trackerUrl,
      timestamp: new Date(),
      rewarded: false
    };

    this.blockedTrackers.get(userId).push(blockedTracker);

    // Calculate reward
    let rewardAmount = EARN_CONFIG.PRIVACY.RATE_PER_TRACKER;
    
    // Bonus multiplier for power users
    if (userDailyCounts[today] >= 100) {
      rewardAmount *= EARN_CONFIG.PRIVACY.BONUS_MULTIPLIER;
    }

    // Credit user
    await this.balanceManager.creditUSD(
      userId,
      rewardAmount,
      'privacy_reward',
      { trackerUrl, rewardAmount }
    );

    blockedTracker.rewarded = true;

    return { rewarded: true, amount: rewardAmount, message: 'Tracker blocked and rewarded' };
  }

  // Get privacy statistics
  getPrivacyStats(userId) {
    const trackers = this.blockedTrackers.get(userId) || [];
    const today = new Date().toDateString();
    const todayTrackers = trackers.filter(
      t => new Date(t.timestamp).toDateString() === today
    );

    return {
      totalBlocked: trackers.length,
      todayBlocked: todayTrackers.length,
      totalEarned: todayTrackers.reduce(
        (sum, t) => sum + (t.rewarded ? EARN_CONFIG.PRIVACY.RATE_PER_TRACKER : 0),
        0
      ),
      bonusMultiplier: todayTrackers.length >= 100 ? EARN_CONFIG.PRIVACY.BONUS_MULTIPLIER : 1
    };
  }

  // Get most common trackers
  getCommonTrackers(limit = 10) {
    const allTrackers = Array.from(this.blockedTrackers.values()).flat();
    const trackerCounts = {};
    
    allTrackers.forEach(tracker => {
      const domain = new URL(tracker.trackerUrl).hostname;
      trackerCounts[domain] = (trackerCounts[domain] || 0) + 1;
    });

    return Object.entries(trackerCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([domain, count]) => ({ domain, count }));
  }
}

// ============================================
// REFERRAL SYSTEM
// ============================================
class ReferralSystem {
  constructor(balanceManager) {
    this.balanceManager = balanceManager;
    this.referralCodes = new Map(); // referralCode -> userId
    this.referrals = new Map(); // userId -> [referredUserId]
    this.referralTiers = new Map(); // userId -> { tier1: [], tier2: [], tier3: [] }
  }

  // Generate a referral code for a user
  generateReferralCode(userId) {
    // Create a unique code (e.g., XTR-ABC123)
    const code = `XTR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    this.referralCodes.set(code, userId);
    return code;
  }

  // Get referral code for a user
  getReferralCode(userId) {
    // Find existing code
    for (const [code, uid] of this.referralCodes) {
      if (uid === userId) return code;
    }
    
    // Generate new code if none exists
    return this.generateReferralCode(userId);
  }

  // Register a new user with a referral code
  async registerWithReferral(newUserId, referralCode) {
    await this.balanceManager.initializeUser(newUserId);
    
    const referrerId = this.referralCodes.get(referralCode);
    
    if (!referrerId) {
      return { success: false, message: 'Invalid referral code' };
    }

    // Record the referral
    if (!this.referrals.has(referrerId)) {
      this.referrals.set(referrerId, []);
    }
    this.referrals.get(referrerId).push(newUserId);

    // Initialize referral tiers for referrer
    if (!this.referralTiers.has(referrerId)) {
      this.referralTiers.set(referrerId, { tier1: [], tier2: [], tier3: [] });
    }
    const tiers = this.referralTiers.get(referrerId);
    tiers.tier1.push(newUserId);

    // Credit both users
    await this.balanceManager.creditUSD(
      referrerId,
      EARN_CONFIG.REFERRAL.REFERRER_BONUS,
      'referral_bonus',
      { referredUser: newUserId, tier: 1 }
    );

    await this.balanceManager.creditUSD(
      newUserId,
      EARN_CONFIG.REFERRAL.USER_BONUS,
      'referral_bonus',
      { referrer: referrerId }
    );

    // Check for tier 2 and 3 bonuses
    const referrerOfReferrer = this.getReferrerOfUser(referrerId);
    if (referrerOfReferrer) {
      // Tier 2 bonus
      await this.balanceManager.creditUSD(
        referrerOfReferrer,
        EARN_CONFIG.REFERRAL.TIER_2_BONUS,
        'referral_bonus',
        { referredUser: newUserId, tier: 2, via: referrerId }
      );

      const tiers2 = this.referralTiers.get(referrerOfReferrer);
      tiers2.tier2.push(newUserId);

      // Tier 3 bonus
      const referrerOfReferrerOfReferrer = this.getReferrerOfUser(referrerOfReferrer);
      if (referrerOfReferrerOfReferrer) {
        await this.balanceManager.creditUSD(
          referrerOfReferrerOfReferrer,
          EARN_CONFIG.REFERRAL.TIER_3_BONUS,
          'referral_bonus',
          { referredUser: newUserId, tier: 3, via: referrerOfReferrer }
        );

        const tiers3 = this.referralTiers.get(referrerOfReferrerOfReferrer);
        tiers3.tier3.push(newUserId);
      }
    }

    return { success: true, message: 'Referral registered', referrerId };
  }

  // Get the referrer of a user
  getReferrerOfUser(userId) {
    for (const [referrerId, users] of this.referrals) {
      if (users.includes(userId)) {
        return referrerId;
      }
    }
    return null;
  }

  // Get referral statistics for a user
  getReferralStats(userId) {
    const directReferrals = this.referrals.get(userId) || [];
    const tiers = this.referralTiers.get(userId) || { tier1: [], tier2: [], tier3: [] };

    return {
      directReferrals: directReferrals.length,
      tier1: tiers.tier1.length,
      tier2: tiers.tier2.length,
      tier3: tiers.tier3.length,
      totalReferrals: directReferrals.length + tiers.tier1.length + tiers.tier2.length + tiers.tier3.length,
      totalEarned: 
        directReferrals.length * EARN_CONFIG.REFERRAL.REFERRER_BONUS +
        tiers.tier2.length * EARN_CONFIG.REFERRAL.TIER_2_BONUS +
        tiers.tier3.length * EARN_CONFIG.REFERRAL.TIER_3_BONUS
    };
  }

  // Get leaderboard (top referrers)
  getLeaderboard(limit = 10) {
    const allReferrers = Array.from(this.referrals.entries());
    
    return allReferrers
      .map(([userId, referrals]) => ({
        userId,
        referrals: referrals.length,
        earned: referrals.length * EARN_CONFIG.REFERRAL.REFERRER_BONUS
      }))
      .sort((a, b) => b.referrals - a.referrals)
      .slice(0, limit);
  }
}

// ============================================
// TOKEN REWARD SYSTEM
// ============================================
class TokenRewardSystem {
  constructor(balanceManager) {
    this.balanceManager = balanceManager;
    this.tasks = new Map(); // taskId -> Task
    this.userTasks = new Map(); // userId -> { taskId: completed }
    this.airdropHistory = []; // [Airdrop]
  }

  // Add a new task
  addTask(task) {
    const taskId = uuidv4();
    this.tasks.set(taskId, {
      id: taskId,
      ...task,
      createdAt: new Date()
    });
    return taskId;
  }

  // Complete a task
  async completeTask(userId, taskId) {
    await this.balanceManager.initializeUser(userId);

    const task = this.tasks.get(taskId);
    if (!task) {
      throw new Error('Task not found');
    }

    // Check if user already completed this task
    if (!this.userTasks.has(userId)) {
      this.userTasks.set(userId, {});
    }
    
    const userTaskProgress = this.userTasks.get(userId);
    if (userTaskProgress[taskId]) {
      return { success: false, message: 'Task already completed' };
    }

    // Mark task as completed
    userTaskProgress[taskId] = true;

    // Credit user with XTC
    await this.balanceManager.creditXTC(
      userId,
      task.reward || EARN_CONFIG.TOKEN.AIRDROP_AMOUNT,
      'task_reward',
      { taskId, taskName: task.name }
    );

    return { success: true, message: 'Task completed', reward: task.reward };
  }

  // Create an airdrop
  async createAirdrop(users, amount, reason) {
    const airdrop = {
      id: uuidv4(),
      users,
      amount,
      reason,
      createdAt: new Date(),
      status: 'pending'
    };

    this.airdropHistory.push(airdrop);

    // Process airdrop
    for (const userId of users) {
      await this.balanceManager.creditXTC(
        userId,
        amount,
        'airdrop',
        { airdropId: airdrop.id, reason }
      );
    }

    airdrop.status = 'completed';
    return airdrop;
  }

  // Get available tasks
  getAvailableTasks(userId) {
    const allTasks = Array.from(this.tasks.values());
    const userTaskProgress = this.userTasks.get(userId) || {};

    return allTasks.filter(task => !userTaskProgress[task.id]);
  }

  // Get user's task history
  getUserTaskHistory(userId) {
    const userTaskProgress = this.userTasks.get(userId) || {};
    const completedTaskIds = Object.keys(userTaskProgress).filter(key => userTaskProgress[key]);
    
    return completedTaskIds.map(taskId => this.tasks.get(taskId));
  }

  // Get airdrop history
  getAirdropHistory(limit = 20) {
    return this.airdropHistory
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, limit);
  }
}

// ============================================
// MAIN EARN SYSTEM EXPORT
// ============================================
class XiantronixEarnSystem {
  constructor() {
    this.balanceManager = new UserBalanceManager();
    this.adSystem = new AdRevenueSystem(this.balanceManager);
    this.searchSystem = new SearchSystem(this.balanceManager);
    this.privacySystem = new PrivacyRewardSystem(this.balanceManager);
    this.referralSystem = new ReferralSystem(this.balanceManager);
    this.tokenSystem = new TokenRewardSystem(this.balanceManager);
    
    // Initialize with default tracker database
    this.privacySystem.loadTrackerDatabase([
      'google-analytics.com',
      'facebook.com',
      'doubleclick.net',
      'googletagmanager.com',
      'adservice.google.com',
      'connect.facebook.net',
      'twitter.com',
      'linkedin.com',
      'hotjar.com',
      'mixpanel.com'
    ]);

    // Initialize with default tasks
    this.initializeDefaultTasks();
  }

  // Initialize default tasks
  initializeDefaultTasks() {
    const defaultTasks = [
      {
        name: 'Share on Twitter',
        description: 'Share Xiantronix on Twitter with #Xiantronix',
        reward: 10,
        type: 'social'
      },
      {
        name: 'Invite 3 Friends',
        description: 'Invite 3 friends to join Xiantronix',
        reward: 50,
        type: 'referral'
      },
      {
        name: 'Use for 7 Days',
        description: 'Use Xiantronix as your default browser for 7 days',
        reward: 20,
        type: 'usage'
      },
      {
        name: 'Refer a Business',
        description: 'Get a business to sign up for Xiantronix',
        reward: 100,
        type: 'business'
      },
      {
        name: 'Enable Ghost Protocol',
        description: 'Enable Ghost Protocol in settings',
        reward: 15,
        type: 'privacy'
      },
      {
        name: 'Stake 100 XTC',
        description: 'Stake at least 100 XTC for 30 days',
        reward: 25,
        type: 'staking'
      }
    ];

    defaultTasks.forEach(task => this.tokenSystem.addTask(task));
  }

  // Get all systems
  getSystems() {
    return {
      balanceManager: this.balanceManager,
      adSystem: this.adSystem,
      searchSystem: this.searchSystem,
      privacySystem: this.privacySystem,
      referralSystem: this.referralSystem,
      tokenSystem: this.tokenSystem
    };
  }

  // Get user dashboard data
  async getUserDashboard(userId) {
    const balance = this.balanceManager.getBalance(userId);
    const adStats = this.adSystem.getAdStats();
    const searchStats = this.searchSystem.getSearchStats(userId);
    const privacyStats = this.privacySystem.getPrivacyStats(userId);
    const referralStats = this.referralSystem.getReferralStats(userId);
    const availableTasks = this.tokenSystem.getAvailableTasks(userId);
    const transactionHistory = this.balanceManager.getTransactionHistory(userId, 10);
    const stakingRewards = await this.balanceManager.calculateStakingRewards(userId);

    return {
      balance,
      adStats,
      searchStats,
      privacyStats,
      referralStats,
      availableTasks,
      transactionHistory,
      stakingRewards,
      referralCode: this.referralSystem.getReferralCode(userId)
    };
  }

  // Process daily rewards (cron job)
  async processDailyRewards() {
    const results = {
      adRewards: await this.adSystem.processAdRewards(),
      stakingRewards: []
    };

    // Process staking rewards for all users
    // In a real implementation, this would be batched
    // For demo purposes, we'll just note that it should be done
    results.stakingRewards = { processed: true };

    return results;
  }
}

// Export the main system
module.exports = {
  XiantronixEarnSystem,
  UserBalanceManager,
  AdRevenueSystem,
  SearchSystem,
  PrivacyRewardSystem,
  ReferralSystem,
  TokenRewardSystem,
  EARN_CONFIG
};
