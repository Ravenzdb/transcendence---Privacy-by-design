// XIANTRONIX Ghost Protocol - Content Script
// Protects user privacy by blocking tracking and fingerprinting

(function() {
    'use strict';

    // Check if Ghost Protocol is enabled
    let isEnabled = true;
    
    // Listen for messages from background
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (request.action === 'enableGhostProtocol') {
            isEnabled = true;
            applyGhostProtocol();
        } else if (request.action === 'disableGhostProtocol') {
            isEnabled = false;
            removeGhostProtocol();
        }
        sendResponse({ success: true });
    });

    // Apply Ghost Protocol
    function applyGhostProtocol() {
        if (!isEnabled) return;

        // 1. Canvas Fingerprinting Protection
        protectCanvas();
        
        // 2. WebRTC Leak Protection
        protectWebRTC();
        
        // 3. WebGL Fingerprinting Protection
        protectWebGL();
        
        // 4. AudioContext Fingerprinting Protection
        protectAudioContext();
        
        // 5. Storage Protection
        protectStorage();
        
        // 6. Navigator Property Protection
        protectNavigator();
        
        // 7. User Agent Protection
        protectUserAgent();
        
        // 8. Screen Resolution Protection
        protectScreen();
        
        // 9. Block known trackers
        blockTrackers();
        
        console.log('XIANTRONIX: Ghost Protocol aktivert');
    }

    // Remove Ghost Protocol
    function removeGhostProtocol() {
        isEnabled = false;
        console.log('XIANTRONIX: Ghost Protocol deaktivert');
    }

    // Canvas Fingerprinting Protection
    function protectCanvas() {
        const originalGetContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type) {
            const context = originalGetContext.apply(this, arguments);
            if (type === '2d') {
                // Override canvas fingerprinting
                const originalToDataURL = context.toDataURL;
                context.toDataURL = function() {
                    // Return a constant fingerprint
                    return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
                };
                
                const originalGetImageData = context.getImageData;
                context.getImageData = function() {
                    // Return blank image data
                    return new ImageData(1, 1);
                };
            }
            return context;
        };
    }

    // WebRTC Leak Protection
    function protectWebRTC() {
        const originalRTCPeerConnection = window.RTCPeerConnection;
        window.RTCPeerConnection = function() {
            const pc = new originalRTCPeerConnection.apply(this, arguments);
            
            // Override createOffer to hide real IP
            const originalCreateOffer = pc.createOffer;
            pc.createOffer = function() {
                return originalCreateOffer.apply(this, arguments).then(offer => {
                    // Modify SDP to use fake IPs
                    offer.sdp = offer.sdp.replace(/\d+\.\d+\.\d+\.\d+/g, '192.0.2.1');
                    return offer;
                });
            };
            
            return pc;
        };
        window.RTCPeerConnection.prototype = originalRTCPeerConnection.prototype;
    }

    // WebGL Fingerprinting Protection
    function protectWebGL() {
        const originalGetExtension = WebGLRenderingContext.prototype.getExtension;
        WebGLRenderingContext.prototype.getExtension = function(name) {
            // Block WebGL fingerprinting extensions
            if (name === 'WEBGL_debug_renderer_info') {
                return null;
            }
            return originalGetExtension.apply(this, arguments);
        };
        
        // Override getParameter for WebGL
        const originalGetParameter = WebGLRenderingContext.prototype.getParameter;
        WebGLRenderingContext.prototype.getParameter = function(pname) {
            // Return fake values for fingerprinting parameters
            if (pname === 37445) { // UNMASKED_RENDERER_WEBGL
                return 'XIANTRONIX';
            }
            if (pname === 37446) { // UNMASKED_VENDOR_WEBGL
                return 'XIANTRONIX';
            }
            return originalGetParameter.apply(this, arguments);
        };
    }

    // AudioContext Fingerprinting Protection
    function protectAudioContext() {
        const originalAudioContext = window.AudioContext || window.webkitAudioContext;
        window.AudioContext = window.AudioContext || window.webkitAudioContext;
        
        if (originalAudioContext) {
            const originalCreate = originalAudioContext.prototype.create;
            // Override AudioContext methods that can be used for fingerprinting
        }
        
        // Override OfflineAudioContext
        window.OfflineAudioContext = function() {
            throw new Error('OfflineAudioContext blocked by Ghost Protocol');
        };
    }

    // Storage Protection
    function protectStorage() {
        // Override localStorage
        const originalLocalStorage = window.localStorage;
        window.localStorage = {
            getItem: function(key) {
                if (key.startsWith('xtr_') || key.startsWith('_ga') || key.startsWith('_fb_')) {
                    return null;
                }
                return originalLocalStorage.getItem.apply(this, arguments);
            },
            setItem: function(key, value) {
                if (key.startsWith('xtr_')) {
                    return originalLocalStorage.setItem.apply(this, arguments);
                }
                if (key.startsWith('_ga') || key.startsWith('_fb_') || key.startsWith('_hj')) {
                    return;
                }
                return originalLocalStorage.setItem.apply(this, arguments);
            },
            removeItem: function(key) {
                if (key.startsWith('_ga') || key.startsWith('_fb_') || key.startsWith('_hj')) {
                    return originalLocalStorage.removeItem.apply(this, arguments);
                }
                return originalLocalStorage.removeItem.apply(this, arguments);
            },
            clear: function() {
                return originalLocalStorage.clear.apply(this, arguments);
            },
            key: function(index) {
                return originalLocalStorage.key.apply(this, arguments);
            },
            length: 0
        };
        
        Object.defineProperty(window.localStorage, 'length', {
            get: function() {
                return originalLocalStorage.length;
            }
        });
    }

    // Navigator Property Protection
    function protectNavigator() {
        // Override navigator properties
        Object.defineProperty(navigator, 'hardwareConcurrency', {
            get: function() {
                return 4; // Always return 4 cores
            },
            configurable: true
        });
        
        Object.defineProperty(navigator, 'deviceMemory', {
            get: function() {
                return 4; // Always return 4GB
            },
            configurable: true
        });
        
        Object.defineProperty(navigator, 'maxTouchPoints', {
            get: function() {
                return 0; // Always return 0
            },
            configurable: true
        });
        
        // Override navigator.plugins
        Object.defineProperty(navigator, 'plugins', {
            get: function() {
                return []; // Return empty array
            },
            configurable: true
        });
        
        // Override navigator.mimeTypes
        Object.defineProperty(navigator, 'mimeTypes', {
            get: function() {
                return []; // Return empty array
            },
            configurable: true
        });
    }

    // User Agent Protection
    function protectUserAgent() {
        const originalUserAgent = navigator.userAgent;
        Object.defineProperty(navigator, 'userAgent', {
            get: function() {
                return 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) XIANTRONIX/1.0';
            },
            configurable: true
        });
        
        // Also override navigator.appVersion
        Object.defineProperty(navigator, 'appVersion', {
            get: function() {
                return '5.0 (Windows NT 10.0; Win64; x64) XIANTRONIX/1.0';
            },
            configurable: true
        });
    }

    // Screen Resolution Protection
    function protectScreen() {
        Object.defineProperty(window.screen, 'width', {
            get: function() {
                return 1920;
            },
            configurable: true
        });
        
        Object.defineProperty(window.screen, 'height', {
            get: function() {
                return 1080;
            },
            configurable: true
        });
        
        Object.defineProperty(window.screen, 'colorDepth', {
            get: function() {
                return 24;
            },
            configurable: true
        });
        
        Object.defineProperty(window.screen, 'pixelDepth', {
            get: function() {
                return 24;
            },
            configurable: true
        });
    }

    // Block known trackers
    function blockTrackers() {
        // Check for and remove known tracker elements
        const trackerSelectors = [
            'iframe[src*="google-analytics"]',
            'iframe[src*="facebook"]',
            'iframe[src*="twitter"]',
            'script[src*="google-analytics"]',
            'script[src*="googlesyndication"]',
            'script[src*="doubleclick"]',
            'script[src*="facebook"]',
            'img[src*="facebook"]',
            'img[src*="google"]',
            '.fb_iframe_widget',
            '.twitter-widget',
            '#google_ads_iframe'
        ];
        
        trackerSelectors.forEach(selector => {
            document.querySelectorAll(selector).forEach(element => {
                element.remove();
                chrome.runtime.sendMessage({ action: 'trackTrackerBlocked', amount: 0.01 });
            });
        });
        
        // Observe DOM changes for dynamically loaded trackers
        const observer = new MutationObserver((mutations) => {
            mutations.forEach(mutation => {
                mutation.addedNodes.forEach(node => {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        trackerSelectors.forEach(selector => {
                            if (node.matches(selector)) {
                                node.remove();
                                chrome.runtime.sendMessage({ action: 'trackTrackerBlocked', amount: 0.01 });
                            }
                            
                            // Check descendants
                            node.querySelectorAll(selector).forEach(el => {
                                el.remove();
                                chrome.runtime.sendMessage({ action: 'trackTrackerBlocked', amount: 0.01 });
                            });
                        });
                    }
                });
            });
        });
        
        observer.observe(document.body, { childList: true, subtree: true });
    }

    // Apply Ghost Protocol on page load
    applyGhostProtocol();
})();
