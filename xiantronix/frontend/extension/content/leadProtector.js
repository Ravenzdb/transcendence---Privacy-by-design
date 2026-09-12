// XIANTRONIX Lead Protector - Content Script
// Protects business leads and data from theft

(function() {
    'use strict';

    let isEnabled = true;
    let protectedFields = new Set();

    // Listen for messages from background
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (request.action === 'enableLeadProtector') {
            isEnabled = true;
        } else if (request.action === 'disableLeadProtector') {
            isEnabled = false;
        }
        sendResponse({ success: true });
    });

    // Encrypt data
    function encryptData(data, key) {
        // In production, use proper encryption
        // For demo, use simple encoding
        if (!data) return data;
        
        try {
            // Simple XOR encryption for demo
            let result = '';
            for (let i = 0; i < data.length; i++) {
                const charCode = data.charCodeAt(i) ^ key.charCodeAt(i % key.length);
                result += String.fromCharCode(charCode);
            }
            return btoa(encodeURIComponent(result));
        } catch (e) {
            console.error('XIANTRONIX: Encryption failed', e);
            return data;
        }
    }

    // Decrypt data
    function decryptData(encryptedData, key) {
        if (!encryptedData) return encryptedData;
        
        try {
            const decoded = decodeURIComponent(atob(encryptedData));
            let result = '';
            for (let i = 0; i < decoded.length; i++) {
                const charCode = decoded.charCodeAt(i) ^ key.charCodeAt(i % key.length);
                result += String.fromCharCode(charCode);
            }
            return result;
        } catch (e) {
            console.error('XIANTRONIX: Decryption failed', e);
            return encryptedData;
        }
    }

    // Get encryption key for current domain
    function getEncryptionKey() {
        // In production, use domain-specific key from server
        // For demo, use a constant key
        return 'XIANTRONIX-LEAD-PROTECTOR-2024';
    }

    // Protect form fields
    function protectFormFields() {
        const forms = document.querySelectorAll('form');
        forms.forEach(form => {
            const inputs = form.querySelectorAll('input, textarea, select');
            inputs.forEach(input => {
                protectInput(input);
            });
        });
    }

    // Protect individual input
    function protectInput(input) {
        if (!isEnabled) return;
        
        // Skip if already protected
        if (protectedFields.has(input)) return;
        protectedFields.add(input);
        
        const key = getEncryptionKey();
        const originalValue = input.value;
        
        // Check if this is a sensitive field
        const sensitiveTypes = ['email', 'password', 'text', 'textarea', 'tel', 'url'];
        const sensitiveNames = ['email', 'phone', 'name', 'address', 'company', 'lead', 'customer'];
        
        const isSensitive = sensitiveTypes.includes(input.type) ||
                          sensitiveNames.some(name => input.name.toLowerCase().includes(name)) ||
                          sensitiveNames.some(name => input.id.toLowerCase().includes(name)) ||
                          sensitiveNames.some(name => input.className.toLowerCase().includes(name));
        
        if (isSensitive) {
            // Encrypt the value
            if (originalValue) {
                input.value = encryptData(originalValue, key);
                input.dataset.xtrEncrypted = 'true';
            }
            
            // Intercept value changes
            const originalAddEventListener = input.addEventListener;
            input.addEventListener = function(type, listener, options) {
                if (type === 'input' || type === 'change') {
                    const originalListener = listener;
                    listener = function(event) {
                        const newValue = event.target.value;
                        if (newValue && !event.target.dataset.xtrEncrypted) {
                            event.target.value = encryptData(newValue, key);
                            event.target.dataset.xtrEncrypted = 'true';
                        }
                        originalListener(event);
                    };
                }
                return originalAddEventListener.call(this, type, listener, options);
            };
            
            // Override value setter
            const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
            Object.defineProperty(input, 'value', {
                get: function() {
                    const val = descriptor.get.call(this);
                    if (val && this.dataset.xtrEncrypted) {
                        return decryptData(val, key);
                    }
                    return val;
                },
                set: function(val) {
                    if (val && !this.dataset.xtrEncrypted) {
                        val = encryptData(val, key);
                        this.dataset.xtrEncrypted = 'true';
                    }
                    descriptor.set.call(this, val);
                }
            });
        }
    }

    // Protect links
    function protectLinks() {
        const links = document.querySelectorAll('a[href*="mailto:"], a[href*="tel:"], a[href*="contact"]');
        links.forEach(link => {
            if (!isEnabled) return;
            
            const href = link.href;
            const key = getEncryptionKey();
            
            // Encrypt email/phone links
            if (href.startsWith('mailto:')) {
                const email = href.substring(7);
                link.href = 'mailto:' + encryptData(email, key);
                link.dataset.xtrProtected = 'true';
            } else if (href.startsWith('tel:')) {
                const phone = href.substring(4);
                link.href = 'tel:' + encryptData(phone, key);
                link.dataset.xtrProtected = 'true';
            }
        });
    }

    // Protect text content
    function protectTextContent() {
        const selectors = ['.email', '.phone', '.contact', '.lead-info', '[data-email], [data-phone]'];
        
        selectors.forEach(selector => {
            document.querySelectorAll(selector).forEach(element => {
                if (!isEnabled) return;
                
                const text = element.textContent;
                const key = getEncryptionKey();
                
                // Check if text looks like email or phone
                if (/[a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9._-]+/.test(text)) {
                    element.textContent = encryptData(text, key);
                    element.dataset.xtrProtected = 'true';
                } else if (/\+?\d{8,}/.test(text)) {
                    element.textContent = encryptData(text, key);
                    element.dataset.xtrProtected = 'true';
                }
            });
        });
    }

    // Block screenshot and copy
    function blockDataTheft() {
        // Block right-click copy
        document.addEventListener('contextmenu', (event) => {
            if (!isEnabled) return;
            
            const target = event.target;
            const sensitiveSelectors = ['.email', '.phone', '.contact', '.lead-info', 'input', 'textarea'];
            
            if (sensitiveSelectors.some(selector => target.closest(selector))) {
                event.preventDefault();
                alert('Kopiering av sensitiv data er blokkert av Xiantronix Lead Protector');
            }
        });
        
        // Block copy event
        document.addEventListener('copy', (event) => {
            if (!isEnabled) return;
            
            const selection = window.getSelection();
            const text = selection.toString();
            
            // Check if selection contains sensitive data
            const sensitivePatterns = [
                /[a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9._-]+/, // Email
                /\+?\d{8,}/, // Phone
                /[A-Za-z0-9]{10,}/ // Long alphanumeric (could be ID)
            ];
            
            if (sensitivePatterns.some(pattern => pattern.test(text))) {
                event.preventDefault();
                alert('Kopiering av sensitiv data er blokkert av Xiantronix Lead Protector');
            }
        });
        
        // Block screenshot (by adding overlay)
        const style = document.createElement('style');
        style.textContent = `
            .xtr-screenshot-blocker {
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(0, 0, 0, 0.1);
                pointer-events: none;
                z-index: 999999;
                display: none;
            }
            .xtr-screenshot-blocker::after {
                content: 'Skjermbilde blokkert av Xiantronix';
                position: absolute;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                color: red;
                font-size: 2rem;
                font-weight: bold;
                text-shadow: 0 0 10px red;
            }
        `;
        document.head.appendChild(style);
        
        const blocker = document.createElement('div');
        blocker.className = 'xtr-screenshot-blocker';
        document.body.appendChild(blocker);
        
        // Detect screenshot attempts
        document.addEventListener('keydown', (event) => {
            if (!isEnabled) return;
            
            // Check for screenshot shortcuts
            if ((event.ctrlKey || event.metaKey) && event.key === 'p') {
                blocker.style.display = 'block';
                setTimeout(() => {
                    blocker.style.display = 'none';
                }, 2000);
            }
        });
    }

    // Monitor for new elements
    function setupObserver() {
        const observer = new MutationObserver((mutations) => {
            mutations.forEach(mutation => {
                mutation.addedNodes.forEach(node => {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        // Check for forms
                        if (node.tagName === 'FORM') {
                            protectFormFields();
                        } else {
                            // Check for inputs in added node
                            node.querySelectorAll('input, textarea, select').forEach(input => {
                                protectInput(input);
                            });
                        }
                        
                        // Check for links
                        node.querySelectorAll('a').forEach(link => {
                            protectLinks();
                        });
                        
                        // Check for text content
                        protectTextContent();
                    }
                });
            });
        });
        
        observer.observe(document.body, { childList: true, subtree: true });
    }

    // Initialize
    function init() {
        if (!isEnabled) return;
        
        protectFormFields();
        protectLinks();
        protectTextContent();
        blockDataTheft();
        setupObserver();
        
        console.log('XIANTRONIX: Lead Protector aktivert');
    }

    // Start
    init();
})();
