// XIANTRONIX Browser Extension - Background Service Worker

// Track ads and rewards
let adImpressions = 0;
let searchQueries = 0;
let trackersBlocked = 0;
let listeningMinutes = 0;

// User session tracking
let userSessions = {};

// Initialize
chrome.runtime.onInstalled.addListener(async () => {
    // Set default settings
    await chrome.storage.local.set({
        ghost_protocol_enabled: true,
        earn_system_enabled: true,
        lead_protection_enabled: true,
        xiantronix_user: null,
        xiantronix_rewards: { ad: 0, search: 0, privacy: 0, listening: 0 },
        xiantronix_stats: { earnedToday: 0, leadsProtected: 0, trackersBlocked: 0 }
    });
    
    // Create context menu
    chrome.contextMenus.create({
        id: 'xiantronix-search',
        title: 'Søk med Xiantronix',
        contexts: ['selection']
    });
    
    chrome.contextMenus.create({
        id: 'xiantronix-protect',
        title: 'Beskytt denne lenken',
        contexts: ['link']
    });
    
    // Set up alarms for periodic rewards
    chrome.alarms.create('daily-reward', { periodInMinutes: 1440 });
    chrome.alarms.create('hourly-sync', { periodInMinutes: 60 });
});

// Context menu click handler
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    if (info.menuItemId === 'xiantronix-search') {
        // Open search with selected text
        const searchUrl = `https://search.xiantronix.com/?q=${encodeURIComponent(info.selectionText)}`;
        chrome.tabs.create({ url: searchUrl });
    } else if (info.menuItemId === 'xiantronix-protect') {
        // Protect the link
        const result = await chrome.storage.local.get(['xiantronix_user']);
        if (result.xiantronix_user) {
            const protectedLink = await protectLink(info.linkUrl);
            chrome.tabs.create({ url: protectedLink });
        }
    }
});

// Alarm handler
chrome.alarms.onAlarm.addListener(async (alarm) => {
    if (alarm.name === 'daily-reward') {
        await checkDailyReward();
    } else if (alarm.name === 'hourly-sync') {
        await syncData();
    }
});

// WebRequest listener for tracker blocking
chrome.webRequest.onBeforeRequest.addListener(
    (details) => {
        const url = details.url.toLowerCase();
        
        // List of known tracker domains
        const trackerDomains = [
            'google-analytics', 'googlesyndication', 'doubleclick', 'facebook',
            'twitter', 'hotjar', 'mixpanel', 'segment', 'amplitude', 'chartbeat',
            'quantcast', 'scorecardresearch', 'comscore', 'newrelic', 'optimizely',
            'intercom', 'zendesk', 'uservoice', 'pendo', 'heap', 'sentry',
            'bugsnag', 'rollbar', 'loggly', 'datadog', 'dynatrace', 'appdynamics'
        ];
        
        // Check if URL contains tracker domain
        const isTracker = trackerDomains.some(domain => url.includes(domain));
        
        if (isTracker) {
            trackersBlocked++;
            updateStats();
            return { cancel: true };
        }
        
        return { cancel: false };
    },
    { urls: ["<all_urls>"] },
    ["blocking"]
);

// WebNavigation listener for ad impressions
chrome.webNavigation.onCompleted.addListener(async (details) => {
    if (details.frameId === 0) { // Only main frame
        adImpressions++;
        
        // Reward for page view
        await addReward('ad', 0.01);
    }
});

// Tab update listener
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
    if (changeInfo.status === 'complete') {
        // Track page view
        const result = await chrome.storage.local.get(['xiantronix_user']);
        if (result.xiantronix_user) {
            await trackPageView(tabId, tab.url);
        }
    }
});

// Track page view
async function trackPageView(tabId, url) {
    // Increment page view count
    await chrome.storage.local.set({
        pageViews: (await chrome.storage.local.get(['pageViews'])).pageViews + 1 || 1
    });
    
    // Check if it's a search engine
    const searchEngines = ['google', 'bing', 'yahoo', 'duckduckgo', 'ecosia', 'startpage'];
    const isSearch = searchEngines.some(engine => url.toLowerCase().includes(engine));
    
    if (isSearch) {
        searchQueries++;
        await addReward('search', 0.05);
    }
}

// Add reward to user
async function addReward(type, amount) {
    const result = await chrome.storage.local.get(['xiantronix_rewards', 'xiantronix_user']);
    
    let rewards = result.xiantronix_rewards || { ad: 0, search: 0, privacy: 0, listening: 0 };
    rewards[type] = (rewards[type] || 0) + amount;
    
    await chrome.storage.local.set({ xiantronix_rewards: rewards });
    
    // Update stats
    await updateStats();
}

// Update statistics
async function updateStats() {
    const result = await chrome.storage.local.get(['xiantronix_stats']);
    const stats = result.xiantronix_stats || {};
    
    stats.trackersBlocked = trackersBlocked;
    stats.adImpressions = adImpressions;
    stats.searchQueries = searchQueries;
    
    await chrome.storage.local.set({ xiantronix_stats: stats });
}

// Check daily reward
async function checkDailyReward() {
    const result = await chrome.storage.local.get(['xiantronix_user', 'lastDailyReward']);
    const today = new Date().toDateString();
    
    if (result.lastDailyReward !== today && result.xiantronix_user) {
        // Give daily reward
        const dailyReward = 1.00; // $1 daily bonus
        
        result.xiantronix_user.balance.usd = (result.xiantronix_user.balance.usd || 0) + dailyReward;
        
        await chrome.storage.local.set({
            xiantronix_user: result.xiantronix_user,
            lastDailyReward: today
        });
        
        // Show notification
        chrome.notifications.create({
            type: 'basic',
            iconUrl: 'icons/icon128.png',
            title: 'XIANTRONIX',
            message: 'Daglig bonus: $1.00 krevet!'
        });
    }
}

// Sync data with server
async function syncData() {
    const result = await chrome.storage.local.get(['xiantronix_user', 'xiantronix_rewards']);
    
    if (result.xiantronix_user) {
        // In production, sync with Xiantronix server
        // For demo, just log
        console.log('Syncing data for user:', result.xiantronix_user.id);
    }
}

// Protect link with Lead Protector
async function protectLink(url) {
    // In production, this would encrypt the URL
    // For demo, just add a tracking parameter
    const separator = url.includes('?') ? '&' : '?';
    return url + separator + 'xtr_protected=true';
}

// Message listener for content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    switch (request.action) {
        case 'trackAdImpression':
            adImpressions++;
            addReward('ad', request.amount || 0.10);
            sendResponse({ success: true });
            break;
            
        case 'trackSearch':
            searchQueries++;
            addReward('search', request.amount || 0.05);
            sendResponse({ success: true });
            break;
            
        case 'trackTrackerBlocked':
            trackersBlocked++;
            addReward('privacy', request.amount || 0.01);
            updateStats();
            sendResponse({ success: true });
            break;
            
        case 'trackListening':
            listeningMinutes += request.minutes || 1;
            addReward('listening', (request.minutes || 1) * 0.02);
            sendResponse({ success: true });
            break;
            
        case 'getUser':
            chrome.storage.local.get(['xiantronix_user'], (result) => {
                sendResponse(result.xiantronix_user);
            });
            return true; // Required for async response
            
        case 'getStats':
            chrome.storage.local.get(['xiantronix_stats'], (result) => {
                sendResponse(result.xiantronix_stats);
            });
            return true;
            
        case 'getRewards':
            chrome.storage.local.get(['xiantronix_rewards'], (result) => {
                sendResponse(result.xiantronix_rewards);
            });
            return true;
            
        default:
            sendResponse({ error: 'Unknown action' });
    }
});

// Keyboard shortcuts
chrome.commands.onCommand.addListener(async (command) => {
    switch (command) {
        case 'toggle-ghost-protocol':
            const ghostResult = await chrome.storage.local.get(['ghost_protocol_enabled']);
            await chrome.storage.local.set({
                ghost_protocol_enabled: !ghostResult.ghost_protocol_enabled
            });
            
            // Update all tabs
            chrome.tabs.query({}, (tabs) => {
                tabs.forEach(tab => {
                    chrome.tabs.sendMessage(tab.id, {
                        action: ghostResult.ghost_protocol_enabled ? 'disableGhostProtocol' : 'enableGhostProtocol'
                    });
                });
            });
            break;
            
        case 'claim-reward':
            const rewardsResult = await chrome.storage.local.get(['xiantronix_rewards']);
            const total = Object.values(rewardsResult.xiantronix_rewards || {}).reduce((sum, amount) => sum + amount, 0);
            
            if (total > 0) {
                const userResult = await chrome.storage.local.get(['xiantronix_user']);
                if (userResult.xiantronix_user) {
                    userResult.xiantronix_user.balance.usd = (userResult.xiantronix_user.balance.usd || 0) + total;
                    
                    await chrome.storage.local.set({
                        xiantronix_user: userResult.xiantronix_user,
                        xiantronix_rewards: { ad: 0, search: 0, privacy: 0, listening: 0 }
                    });
                    
                    chrome.notifications.create({
                        type: 'basic',
                        iconUrl: 'icons/icon128.png',
                        title: 'XIANTRONIX',
                        message: 'Du krevde $' + total.toFixed(2) + '!'
                    });
                }
            }
            break;
            
        case 'open-dashboard':
            chrome.tabs.create({ url: 'https://xiantronix.com/dashboard' });
            break;
    }
});
