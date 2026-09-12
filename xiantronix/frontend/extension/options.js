// XIANTRONIX Browser Extension - Options JavaScript

// State
let settings = {};
let user = null;
let stats = {};

// Initialize
async function init() {
    // Load all settings
    const result = await chrome.storage.local.get(null);
    settings = result || {};
    user = result.xiantronix_user || null;
    stats = result.xiantronix_stats || {};
    
    // Update UI
    updateUI();
    updateToggles();
    
    // Load profile
    if (user) {
        document.getElementById('user-name').value = user.name || '';
        document.getElementById('user-email').value = user.email || '';
        document.getElementById('user-referral').value = user.referralCode || '';
    }
}

// Update UI with stats
function updateUI() {
    document.getElementById('total-earned').textContent = '$' + ((user?.balance?.usd || 0) + (stats.totalEarned || 0)).toFixed(2);
    document.getElementById('today-earned').textContent = '$' + (stats.earnedToday || 0).toFixed(2);
    document.getElementById('trackers-blocked').textContent = stats.trackersBlocked || 0;
    document.getElementById('leads-protected').textContent = stats.leadsProtected || 0;
}

// Update toggle states
function updateToggles() {
    const toggleSettings = [
        'ghost_protocol_enabled', 'canvas_protection_enabled', 'webrtc_protection_enabled',
        'webgl_protection_enabled', 'ads_enabled', 'search_enabled',
        'privacy_rewards_enabled', 'listening_rewards_enabled', 'leadlock_enabled',
        'aiagent_enabled', 'spy_enabled', 'debug_enabled'
    ];
    
    toggleSettings.forEach(setting => {
        const toggle = document.getElementById(setting + '-toggle');
        if (toggle) {
            if (settings[setting] !== false) {
                toggle.classList.add('active');
            } else {
                toggle.classList.remove('active');
            }
        }
    });
}

// Toggle setting
async function toggleSetting(setting) {
    settings[setting] = !settings[setting];
    await chrome.storage.local.set({ [setting]: settings[setting] });
    
    // Update toggle
    const toggle = document.getElementById(setting + '-toggle');
    if (toggle) {
        toggle.classList.toggle('active');
    }
    
    // Send message to background to update content scripts
    chrome.runtime.sendMessage({ action: 'updateSetting', setting: setting, value: settings[setting] });
}

// Save profile
async function saveProfile() {
    const name = document.getElementById('user-name').value;
    const email = document.getElementById('user-email').value;
    
    if (!user) {
        user = { id: 'user-' + Date.now(), balance: { usd: 0, xtc: 0 } };
    }
    
    user.name = name;
    user.email = email;
    
    if (!user.referralCode) {
        user.referralCode = 'XTR-' + Math.random().toString(36).substr(2, 6).toUpperCase();
    }
    
    await chrome.storage.local.set({ xiantronix_user: user });
    
    document.getElementById('user-referral').value = user.referralCode;
    
    alert('Profil lagret!');
}

// Reset settings
async function resetSettings() {
    if (!confirm('Er du sikker på at du vil nullstille alle innstillinger?')) {
        return;
    }
    
    const defaultSettings = {
        ghost_protocol_enabled: true,
        canvas_protection_enabled: true,
        webrtc_protection_enabled: true,
        webgl_protection_enabled: true,
        ads_enabled: true,
        search_enabled: true,
        privacy_rewards_enabled: true,
        listening_rewards_enabled: true,
        leadlock_enabled: true,
        aiagent_enabled: false,
        spy_enabled: false,
        debug_enabled: false
    };
    
    await chrome.storage.local.set(defaultSettings);
    settings = defaultSettings;
    
    updateToggles();
    alert('Innstillinger nullstilt!');
}

// Export data
async function exportData() {
    const result = await chrome.storage.local.get(null);
    const data = JSON.stringify(result, null, 2);
    
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    chrome.downloads.download({
        url: url,
        filename: 'xiantronix-data-' + new Date().toISOString() + '.json'
    });
    
    alert('Data eksportert!');
}

// Clear all data
async function clearData() {
    if (!confirm('Er du sikker på at du vil slette ALL data? Dette kan ikke angres!')) {
        return;
    }
    
    await chrome.storage.local.clear();
    settings = {};
    user = null;
    stats = {};
    
    updateUI();
    updateToggles();
    
    document.getElementById('user-name').value = '';
    document.getElementById('user-email').value = '';
    document.getElementById('user-referral').value = '';
    
    alert('All data slettet!');
}

// Initialize on load
document.addEventListener('DOMContentLoaded', init);
