// XIANTRONIX Earn Tracker - Content Script
// Tracks user activity for earning rewards

(function() {
    'use strict';

    let isTracking = true;
    let lastActivityTime = Date.now();
    let activeTabId = null;

    // Listen for messages from background
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (request.action === 'enableEarnTracker') {
            isTracking = true;
        } else if (request.action === 'disableEarnTracker') {
            isTracking = false;
        }
        sendResponse({ success: true });
    });

    // Track page visibility
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
            lastActivityTime = Date.now();
            activeTabId = null;
        }
    });

    // Track clicks
    document.addEventListener('click', (event) => {
        if (!isTracking) return;
        
        // Don't track clicks on our own elements
        if (event.target.closest && event.target.closest('.xtr-ignore')) {
            return;
        }
        
        // Track ad clicks
        const adSelectors = [
            'a[href*="ad"]',
            'a[href*="ads"]',
            'a[href*="advertisement"]',
            'a[href*="sponsored"]',
            '.ad',
            '.ad-unit',
            '.ad-banner',
            '.ad-container'
        ];
        
        adSelectors.forEach(selector => {
            if (event.target.closest(selector)) {
                chrome.runtime.sendMessage({ action: 'trackAdImpression', amount: 0.10 });
            }
        });
        
        lastActivityTime = Date.now();
    });

    // Track mouse movements (for engagement)
    let mouseMoveCount = 0;
    document.addEventListener('mousemove', () => {
        if (!isTracking) return;
        mouseMoveCount++;
        
        // Every 100 mouse movements = engagement reward
        if (mouseMoveCount % 100 === 0) {
            chrome.runtime.sendMessage({ action: 'trackAdImpression', amount: 0.01 });
        }
        
        lastActivityTime = Date.now();
    });

    // Track scrolling
    let scrollCount = 0;
    window.addEventListener('scroll', () => {
        if (!isTracking) return;
        scrollCount++;
        
        // Every 50 scrolls = engagement reward
        if (scrollCount % 50 === 0) {
            chrome.runtime.sendMessage({ action: 'trackAdImpression', amount: 0.01 });
        }
        
        lastActivityTime = Date.now();
    });

    // Track keyboard input
    document.addEventListener('keydown', (event) => {
        if (!isTracking) return;
        
        // Don't track our own shortcuts
        if (event.ctrlKey || event.metaKey || event.altKey) {
            return;
        }
        
        lastActivityTime = Date.now();
    });

    // Track form submissions (search)
    document.addEventListener('submit', (event) => {
        if (!isTracking) return;
        
        const form = event.target;
        const action = form.action.toLowerCase();
        const method = form.method.toLowerCase();
        
        // Check if it's a search form
        const searchIndicators = [
            'search', 'sok', 'query', 'q=', 's=', 'query='
        ];
        
        const isSearch = searchIndicators.some(indicator => 
            action.includes(indicator) || 
            (form.querySelector('input[name]') && 
             form.querySelector('input[name]').name.toLowerCase().includes(indicator))
        );
        
        if (isSearch) {
            chrome.runtime.sendMessage({ action: 'trackSearch', amount: 0.05 });
        }
        
        lastActivityTime = Date.now();
    });

    // Track links clicked
    document.addEventListener('click', (event) => {
        if (!isTracking) return;
        
        let target = event.target;
        while (target && target.tagName !== 'A') {
            target = target.parentNode;
        }
        
        if (target && target.tagName === 'A') {
            const href = target.href.toLowerCase();
            
            // Check if it's a search link
            const searchEngines = ['google', 'bing', 'yahoo', 'duckduckgo', 'ecosia', 'startpage'];
            const isSearch = searchEngines.some(engine => href.includes(engine));
            
            if (isSearch) {
                chrome.runtime.sendMessage({ action: 'trackSearch', amount: 0.05 });
            }
        }
    }, true); // Use capture phase

    // Track audio/video playback (listening rewards)
    const trackMedia = () => {
        const mediaElements = document.querySelectorAll('audio, video');
        mediaElements.forEach(media => {
            media.addEventListener('play', () => {
                if (!isTracking) return;
                
                // Start tracking listening time
                const interval = setInterval(() => {
                    if (media.paused || media.ended) {
                        clearInterval(interval);
                        return;
                    }
                    
                    // Every minute of listening = reward
                    chrome.runtime.sendMessage({ action: 'trackListening', minutes: 1 });
                }, 60000); // 1 minute
                
                // Store interval on element for cleanup
                media._xtrInterval = interval;
            });
            
            media.addEventListener('pause', () => {
                if (media._xtrInterval) {
                    clearInterval(media._xtrInterval);
                    delete media._xtrInterval;
                }
            });
            
            media.addEventListener('ended', () => {
                if (media._xtrInterval) {
                    clearInterval(media._xtrInterval);
                    delete media._xtrInterval;
                }
            });
        });
    };

    // Track YouTube videos specifically
    const trackYouTube = () => {
        const ytPlayer = document.querySelector('.html5-video-container video');
        if (ytPlayer) {
            let lastTime = 0;
            const checkInterval = setInterval(() => {
                if (!ytPlayer || !isTracking) {
                    clearInterval(checkInterval);
                    return;
                }
                
                const currentTime = ytPlayer.currentTime;
                if (currentTime > lastTime && currentTime % 60 < 1) {
                    // Every minute of YouTube = listening reward
                    chrome.runtime.sendMessage({ action: 'trackListening', minutes: 1 });
                }
                lastTime = currentTime;
            }, 1000);
        }
    };

    // Track page load
    window.addEventListener('load', () => {
        if (!isTracking) return;
        
        // Check if this is a search results page
        const searchIndicators = [
            '/search', '/sok', '?q=', '?s=', '?query='
        ];
        
        const isSearch = searchIndicators.some(indicator => 
            window.location.href.toLowerCase().includes(indicator)
        );
        
        if (isSearch) {
            chrome.runtime.sendMessage({ action: 'trackSearch', amount: 0.05 });
        }
        
        // Track media on page
        trackMedia();
        trackYouTube();
        
        // Check for ads on page
        trackAds();
    });

    // Track ads on page
    const trackAds = () => {
        const adSelectors = [
            'iframe[src*="ads"]',
            'iframe[src*="ad"]',
            '.ad',
            '.ad-unit',
            '.ad-banner',
            '.ad-container',
            '.google-auto-placed',
            '#google_ads_iframe'
        ];
        
        const observer = new MutationObserver(() => {
            if (!isTracking) return;
            
            adSelectors.forEach(selector => {
                document.querySelectorAll(selector).forEach(ad => {
                    // Check if ad is visible
                    const rect = ad.getBoundingClientRect();
                    if (rect.width > 0 && rect.height > 0) {
                        chrome.runtime.sendMessage({ action: 'trackAdImpression', amount: 0.01 });
                    }
                });
            });
        });
        
        observer.observe(document.body, { childList: true, subtree: true });
    };

    // Start tracking
    trackMedia();
    trackYouTube();
    trackAds();
    
    console.log('XIANTRONIX: Earn Tracker aktivert');
})();
