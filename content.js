// Content script for semantic search and highlighting functionality

// Store original styles for cleanup
let highlightedElements = [];

// Listen for messages from background script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === 'highlight') {
        highlightText(request.query);
        sendResponse({ success: true });
    } else if (request.type === 'extract') {
        // Extract page content for indexing
        const content = extractPageContent();
        sendResponse(content);
    } else if (request.type === 'clear_highlights') {
        clearHighlights();
        sendResponse({ success: true });
    }
    return true;
});

/**
 * Extracts meaningful content from the page
 */
function extractPageContent() {
    // Remove script and style elements
    const clonedDoc = document.cloneNode(true);
    const scripts = clonedDoc.querySelectorAll('script, style, nav, header, footer, aside');
    scripts.forEach(el => el.remove());
    
    // Get main content areas
    const contentSelectors = [
        'main', 'article', '[role="main"]', '.content', '.post', '.article',
        '#content', '#main', '.main-content', '.entry-content'
    ];
    
    let mainContent = '';
    for (const selector of contentSelectors) {
        const element = clonedDoc.querySelector(selector);
        if (element) {
            mainContent = element.innerText;
            break;
        }
    }
    
    // Fallback to body content if no main content found
    if (!mainContent) {
        mainContent = clonedDoc.body ? clonedDoc.body.innerText : document.body.innerText;
    }
    
    return {
        url: window.location.href,
        title: document.title,
        content: mainContent.trim(),
        timestamp: new Date().toISOString()
    };
}

/**
 * Highlights text matching the search query
 */
function highlightText(query) {
    // Clear previous highlights
    clearHighlights();
    
    if (!query || query.length < 2) return;
    
    const searchTerms = query.toLowerCase().split(/\s+/).filter(term => term.length > 2);
    if (searchTerms.length === 0) return;
    
    // Create a TreeWalker to find text nodes
    const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
        {
            acceptNode: function(node) {
                // Skip script, style, and already highlighted elements
                const parent = node.parentElement;
                if (!parent || 
                    parent.tagName === 'SCRIPT' || 
                    parent.tagName === 'STYLE' ||
                    parent.classList.contains('semantic-highlight')) {
                    return NodeFilter.FILTER_REJECT;
                }
                return NodeFilter.FILTER_ACCEPT;
            }
        }
    );
    
    const textNodes = [];
    let node;
    while (node = walker.nextNode()) {
        textNodes.push(node);
    }
    
    // Process each text node
    textNodes.forEach(textNode => {
        const text = textNode.textContent;
        const lowerText = text.toLowerCase();
        
        // Check if any search terms are in this text
        const matches = [];
        searchTerms.forEach(term => {
            let index = lowerText.indexOf(term);
            while (index !== -1) {
                matches.push({ start: index, end: index + term.length, term });
                index = lowerText.indexOf(term, index + 1);
            }
        });
        
        if (matches.length > 0) {
            // Sort matches by position
            matches.sort((a, b) => a.start - b.start);
            
            // Create highlighted version
            let highlightedHTML = '';
            let lastIndex = 0;
            
            matches.forEach(match => {
                // Add text before match
                highlightedHTML += escapeHtml(text.substring(lastIndex, match.start));
                
                // Add highlighted match
                highlightedHTML += `<span class="semantic-highlight" style="background-color: #ffff00; padding: 2px; border-radius: 3px; font-weight: bold;">${escapeHtml(text.substring(match.start, match.end))}</span>`;
                
                lastIndex = match.end;
            });
            
            // Add remaining text
            highlightedHTML += escapeHtml(text.substring(lastIndex));
            
            // Replace the text node with highlighted HTML
            const wrapper = document.createElement('span');
            wrapper.innerHTML = highlightedHTML;
            textNode.parentNode.replaceChild(wrapper, textNode);
            highlightedElements.push(wrapper);
        }
    });
    
    // Scroll to first highlight
    if (highlightedElements.length > 0) {
        const firstHighlight = highlightedElements[0].querySelector('.semantic-highlight');
        if (firstHighlight) {
            firstHighlight.scrollIntoView({ behavior: 'smooth', block: 'center' });
            
            // Add a pulsing effect to the first highlight
            firstHighlight.style.animation = 'pulse 2s ease-in-out 3';
            
            // Add pulse animation if not already present
            if (!document.getElementById('semantic-highlight-styles')) {
                const style = document.createElement('style');
                style.id = 'semantic-highlight-styles';
                style.textContent = `
                    @keyframes pulse {
                        0% { background-color: #ffff00; }
                        50% { background-color: #ff6b6b; }
                        100% { background-color: #ffff00; }
                    }
                `;
                document.head.appendChild(style);
            }
        }
    }
    
    // Show notification
    showNotification(`Found ${highlightedElements.length} matches for "${query}"`);
}

/**
 * Clears all highlights
 */
function clearHighlights() {
    highlightedElements.forEach(wrapper => {
        const parent = wrapper.parentNode;
        if (parent) {
            parent.replaceChild(document.createTextNode(wrapper.textContent), wrapper);
            parent.normalize(); // Merge adjacent text nodes
        }
    });
    highlightedElements = [];
}

/**
 * Escapes HTML characters
 */
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

/**
 * Shows a temporary notification
 */
function showNotification(message) {
    // Remove existing notification
    const existing = document.getElementById('semantic-search-notification');
    if (existing) existing.remove();
    
    const notification = document.createElement('div');
    notification.id = 'semantic-search-notification';
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #4CAF50;
        color: white;
        padding: 12px 20px;
        border-radius: 6px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        z-index: 10000;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 14px;
        max-width: 300px;
        animation: slideIn 0.3s ease-out;
    `;
    
    notification.textContent = message;
    document.body.appendChild(notification);
    
    // Add slide-in animation
    if (!document.getElementById('notification-styles')) {
        const style = document.createElement('style');
        style.id = 'notification-styles';
        style.textContent = `
            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
        `;
        document.head.appendChild(style);
    }
    
    // Auto-remove after 3 seconds
    setTimeout(() => {
        if (notification.parentNode) {
            notification.style.animation = 'slideIn 0.3s ease-out reverse';
            setTimeout(() => notification.remove(), 300);
        }
    }, 3000);
}

// Load Context Analyzer
function loadContextAnalyzer() {
    return new Promise((resolve, reject) => {
        if (window.contextAnalyzer) {
            return resolve();
        }
        
        const script = document.createElement('script');
        script.src = chrome.runtime.getURL('context_analyzer.js');
        script.onload = () => resolve();
        script.onerror = (e) => {
            console.error('Failed to load context analyzer:', e);
            reject(new Error('Failed to load context analyzer.'));
        };
        document.head.appendChild(script);
    });
}

// Auto-index current page when script loads
window.addEventListener('load', () => {
    // Small delay to ensure page is fully rendered
    setTimeout(async () => {
        const content = extractPageContent();
        if (content.content && content.content.length > 100) {
            // Send for indexing
            chrome.runtime.sendMessage({
                type: 'auto_index',
                content: content
            });
            
            // Analyze with Context Analyzer
            try {
                await loadContextAnalyzer();
                const analysis = await window.contextAnalyzer.analyzePage(content);
                
                // Send analysis results to background script
                chrome.runtime.sendMessage({
                    type: 'context_analysis',
                    analysis: analysis,
                    insights: window.contextAnalyzer.getInsights()
                });
                
                // Show context insights if available
                if (analysis.suggestedTopics.length > 0) {
                    showContextInsight(analysis);
                }
            } catch (error) {
                console.error('Context analysis failed:', error);
            }
        }
    }, 2000);
});

// Show context insights to user
function showContextInsight(analysis) {
    // Only show if we have meaningful suggestions
    if (analysis.suggestedTopics.length === 0 && analysis.relatedPages.length === 0) {
        return;
    }
    
    // Remove existing insight
    const existing = document.getElementById('context-insight-notification');
    if (existing) existing.remove();
    
    const insight = document.createElement('div');
    insight.id = 'context-insight-notification';
    insight.style.cssText = `
        position: fixed;
        top: 60px;
        right: 20px;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        padding: 16px 20px;
        border-radius: 12px;
        box-shadow: 0 8px 24px rgba(0,0,0,0.3);
        z-index: 10001;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 13px;
        max-width: 320px;
        animation: contextSlideIn 0.5s ease-out;
        cursor: pointer;
    `;
    
    let content = '<div style="font-weight: 600; margin-bottom: 8px;">🧠 Smart Context</div>';
    
    if (analysis.suggestedTopics.length > 0) {
        content += `<div style="margin-bottom: 6px;">📊 Related topics: ${analysis.suggestedTopics.join(', ')}</div>`;
    }
    
    if (analysis.relatedPages.length > 0) {
        content += `<div>🔗 Found ${analysis.relatedPages.length} related pages in your history</div>`;
    }
    
    content += '<div style="font-size: 11px; opacity: 0.8; margin-top: 8px;">Click to dismiss</div>';
    
    insight.innerHTML = content;
    document.body.appendChild(insight);
    
    // Add animation styles
    if (!document.getElementById('context-insight-styles')) {
        const style = document.createElement('style');
        style.id = 'context-insight-styles';
        style.textContent = `
            @keyframes contextSlideIn {
                from { transform: translateX(100%) scale(0.8); opacity: 0; }
                to { transform: translateX(0) scale(1); opacity: 1; }
            }
            @keyframes contextSlideOut {
                from { transform: translateX(0) scale(1); opacity: 1; }
                to { transform: translateX(100%) scale(0.8); opacity: 0; }
            }
        `;
        document.head.appendChild(style);
    }
    
    // Auto-dismiss after 8 seconds
    const dismissTimeout = setTimeout(() => {
        dismissInsight();
    }, 8000);
    
    // Click to dismiss
    insight.addEventListener('click', () => {
        clearTimeout(dismissTimeout);
        dismissInsight();
    });
    
    function dismissInsight() {
        if (insight.parentNode) {
            insight.style.animation = 'contextSlideOut 0.3s ease-out';
            setTimeout(() => insight.remove(), 300);
        }
    }
}

