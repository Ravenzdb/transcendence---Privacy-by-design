// XIANTRONIX Browser Extension - Popup JavaScript

// State
let user = null;
let pendingRewards = {
    ad: 0,
    search: 0,
    privacy: 0,
    listening: 0
};
let totalEarnedToday = 0;
let leadsProtected = 0;

// Initialize
async function init() {
    // Load user data
    const result = await chrome.storage.local.get(['xiantronix_user', 'xiantronix_rewards', 'xiantronix_stats']);
    
    if (result.xiantronix_user) {
        user = result.xiantronix_user;
        updateUI();
    }
    
    if (result.xiantronix_rewards) {
        pendingRewards = result.xiantronix_rewards;
    }
    
    if (result.xiantronix_stats) {
        totalEarnedToday = result.xiantronix_stats.earnedToday || 0;
        leadsProtected = result.xiantronix_stats.leadsProtected || 0;
    }
    
    // Load Ghost Protocol status
    const ghostResult = await chrome.storage.local.get(['ghost_protocol_enabled']);
    if (ghostResult.ghost_protocol_enabled) {
        document.getElementById('ghost-toggle').classList.add('active');
    }
    
    // Update rewards display
    updateRewards();
}

// Update UI with user data
function updateUI() {
    if (user) {
        document.getElementById('balance').textContent = '$' + (user.balance?.usd || 0).toFixed(2);
        document.getElementById('xtc').textContent = (user.balance?.xtc || 0).toFixed(2);
        document.getElementById('referral-code').textContent = user.referralCode || 'XTR-ABC123';
    }
    
    document.getElementById('earned-today').textContent = '$' + totalEarnedToday.toFixed(2);
    document.getElementById('leads-protected').textContent = leadsProtected;
}

// Update rewards display
function updateRewards() {
    const total = Object.values(pendingRewards).reduce((sum, amount) => sum + amount, 0);
    document.getElementById('total-reward').textContent = total.toFixed(2);
}

// Tab switching
function showTab(tabName) {
    // Update nav
    document.querySelectorAll('.nav a').forEach(a => a.classList.remove('active'));
    event.target.classList.add('active');
    
    // Update content
    document.querySelectorAll('.tab').forEach(tab => tab.classList.remove('active'));
    document.getElementById(tabName + '-tab').classList.add('active');
}

// Claim reward
async function claimReward(type) {
    const amount = {
        ad: 0.10,
        search: 0.05,
        privacy: 0.01,
        listening: 0.02
    }[type];
    
    if (!amount) return;
    
    pendingRewards[type] = (pendingRewards[type] || 0) + amount;
    totalEarnedToday += amount;
    
    // Save
    await chrome.storage.local.set({
        xiantronix_rewards: pendingRewards,
        xiantronix_stats: { earnedToday: totalEarnedToday, leadsProtected }
    });
    
    updateRewards();
    updateUI();
    
    // Show notification
    chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon128.png',
        title: 'XIANTRONIX',
        message: 'Du tjente $' + amount.toFixed(2) + ' for ' + type + '!'
    });
}

// Claim all rewards
async function claimAllRewards() {
    const total = Object.values(pendingRewards).reduce((sum, amount) => sum + amount, 0);
    
    if (total === 0) {
        alert('Ingen belønninger å kreve');
        return;
    }
    
    // Update user balance
    if (!user) {
        // Create demo user if not exists
        user = {
            id: 'user-' + Date.now(),
            name: 'Bruker',
            email: 'user@example.com',
            balance: { usd: 0, xtc: 0 },
            referralCode: 'XTR-' + Math.random().toString(36).substr(2, 6).toUpperCase()
        };
    }
    
    user.balance.usd = (user.balance.usd || 0) + total;
    
    // Save
    await chrome.storage.local.set({
        xiantronix_user: user,
        xiantronix_rewards: { ad: 0, search: 0, privacy: 0, listening: 0 },
        xiantronix_stats: { earnedToday: totalEarnedToday, leadsProtected }
    });
    
    pendingRewards = { ad: 0, search: 0, privacy: 0, listening: 0 };
    totalEarnedToday = 0;
    
    updateRewards();
    updateUI();
    
    // Show notification
    chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon128.png',
        title: 'XIANTRONIX',
        message: 'Du krevde $' + total.toFixed(2) + '!'
    });
}

// Toggle Ghost Protocol
async function toggleGhostProtocol() {
    const toggle = document.getElementById('ghost-toggle');
    const isEnabled = toggle.classList.contains('active');
    
    if (isEnabled) {
        toggle.classList.remove('active');
        await chrome.storage.local.set({ ghost_protocol_enabled: false });
        
        // Send message to content scripts to disable
        chrome.tabs.query({}, (tabs) => {
            tabs.forEach(tab => {
                chrome.tabs.sendMessage(tab.id, { action: 'disableGhostProtocol' });
            });
        });
    } else {
        toggle.classList.add('active');
        await chrome.storage.local.set({ ghost_protocol_enabled: true });
        
        // Send message to content scripts to enable
        chrome.tabs.query({}, (tabs) => {
            tabs.forEach(tab => {
                chrome.tabs.sendMessage(tab.id, { action: 'enableGhostProtocol' });
            });
        });
    }
}

// Copy referral code
async function copyReferralCode() {
    const code = document.getElementById('referral-code').textContent;
    
    try {
        await navigator.clipboard.writeText(code);
        alert('Referanskode kopiert: ' + code);
    } catch (e) {
        // Fallback for older browsers
        const textarea = document.createElement('textarea');
        textarea.value = code;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        alert('Referanskode kopiert: ' + code);
    }
}

// Open functions
function openLeadProtector() {
    chrome.tabs.create({ url: chrome.runtime.getURL('leadProtector.html') });
}

function openAIAgent() {
    chrome.tabs.create({ url: chrome.runtime.getURL('aiAgent.html') });
}

function openSpy() {
    chrome.tabs.create({ url: chrome.runtime.getURL('spy.html') });
}

function openAnalytics() {
    chrome.tabs.create({ url: chrome.runtime.getURL('analytics.html') });
}

function openDashboard() {
    chrome.tabs.create({ url: 'https://xiantronix.com/dashboard' });
}

function openOptions() {
    chrome.runtime.openOptionsPage();
}

// Initialize on load
document.addEventListener('DOMContentLoaded', init);
