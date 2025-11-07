const API_URL = 'http://127.0.0.1:5002';

// Store insights data
let insightsData = {
  insights: [],
  stats: {
    totalPages: 0,
    uniqueDomains: 0,
    topTopics: [],
    topDomains: []
  }
};

// Listener for messages from popup or content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'search') {
    fetch(`${API_URL}/search`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: request.query }),
    })
    .then(response => response.json())
    .then(data => {
      sendResponse(data);
    })
    .catch(error => {
      console.error('Error during search:', error);
      sendResponse([]);
    });
    return true; // Indicates that the response is sent asynchronously
  } else if (request.type === 'open_and_highlight') {
    chrome.tabs.create({ url: request.url }, (tab) => {
      // Use a listener to wait for the tab to be fully loaded
      const listener = (tabId, changeInfo) => {
        if (tabId === tab.id && changeInfo.status === 'complete') {
          // Send the highlight message
          chrome.tabs.sendMessage(tabId, { type: 'highlight', query: request.query });
          // Remove the listener to avoid it firing multiple times
          chrome.tabs.onUpdated.removeListener(listener);
        }
      };
      chrome.tabs.onUpdated.addListener(listener);
    });
    return true; // Indicate async response
  } else if (request.type === 'get_content') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      chrome.tabs.sendMessage(tabs[0].id, { type: 'extract' }, (response) => {
        sendResponse(response);
      });
    });
    return true;
  } else if (request.type === 'manual_index') {
    // Manual indexing from popup - extract content first
    console.log('Manual index request for URL:', request.url);
    
    // Get the current tab and extract content
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      chrome.tabs.sendMessage(tabs[0].id, { type: 'extract' }, (contentResponse) => {
        if (chrome.runtime.lastError || !contentResponse) {
          console.log('Content extraction failed, trying direct URL fetch');
          // Fallback to direct URL indexing
          indexWithUrl(request.url, sendResponse);
        } else {
          console.log('Content extracted, indexing with content');
          // Index with extracted content
          indexWithContent(request.url, contentResponse.content, sendResponse);
        }
      });
    });
    return true;
  } else if (request.type === 'auto_index') {
    // Auto-indexing from content script
    const content = request.content;
    if (content && content.url && content.content) {
      fetch(`${API_URL}/index`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url: content.url }),
      })
      .then(response => response.json())
      .then(data => {
        console.log('Auto-indexed:', content.url, data.status);
      })
      .catch(error => {
        console.error('Error during auto-indexing:', error);
      });
    }
    return false;
  } else if (request.type === 'get_stats') {
    // Get indexing statistics
    fetch(`${API_URL}/`)
    .then(response => response.json())
    .then(data => {
      sendResponse({ 
        totalPages: 0, // We don't have this info from the current API
        status: data.status,
        modelLoaded: data.model_loaded 
      });
    })
    .catch(error => {
      console.error('Error getting stats:', error);
      sendResponse(null);
    });
    return true;
  } else if (request.type === 'context_analysis') {
    // Store context analysis results
    if (request.insights) {
      insightsData.insights = request.insights;
    }
    if (request.analysis) {
      // Update stats based on analysis
      updateInsightsStats();
    }
    return false;
  } else if (request.type === 'get_insights') {
    // Return current insights data
    sendResponse(insightsData);
    return true;
  }
});

// Update insights statistics
function updateInsightsStats() {
  // Get data from chrome storage or maintain in memory
  chrome.storage.local.get(['browsingStats'], (result) => {
    if (result.browsingStats) {
      insightsData.stats = result.browsingStats;
    }
  });
}

// Helper function to index with extracted content
function indexWithContent(url, content, sendResponse) {
  fetch(`${API_URL}/index`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ url: url, content: content }),
  })
  .then(response => response.json())
  .then(data => {
    console.log('Backend response:', data);
    const isSuccess = data.status === 'success' || data.status === 'already_indexed';
    console.log('Sending success response:', isSuccess, data);
    sendResponse({ success: isSuccess, data });
  })
  .catch(error => {
    console.error('Error during content indexing:', error);
    sendResponse({ success: false, error: error.message });
  });
}

// Helper function to index with URL only (fallback)
function indexWithUrl(url, sendResponse) {
  fetch(`${API_URL}/index`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ url: url }),
  })
  .then(response => response.json())
  .then(data => {
    console.log('Backend response:', data);
    const isSuccess = data.status === 'success' || data.status === 'already_indexed';
    console.log('Sending success response:', isSuccess, data);
    sendResponse({ success: isSuccess, data });
  })
  .catch(error => {
    console.error('Error during URL indexing:', error);
    sendResponse({ success: false, error: error.message });
  });
}

// Listener for tab updates to trigger indexing
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  // Ensure the page is fully loaded and has a valid URL
  if (changeInfo.status === 'complete' && tab.url && tab.url.startsWith('http')) {
    // Check against excluded sites
    const excludedUrls = [
      'mail.google.com',
      'web.whatsapp.com',
      'accounts.google.com',
      'myaccount.google.com',
      'banking.',
      'secure.',
      'login.',
      'auth.',
      'admin.',
      'dashboard.',
      'paypal.com',
      'stripe.com',
      'facebook.com/messages',
      'messenger.com',
      'slack.com',
      'discord.com',
      'teams.microsoft.com'
    ];
    const isExcluded = excludedUrls.some(excludedUrl => tab.url.includes(excludedUrl));

    if (!isExcluded) {
      console.log('Indexing URL:', tab.url);
      fetch(`${API_URL}/index`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url: tab.url }),
      })
      .then(response => response.json())
      .then(data => {
        if (data.status === 'success') {
          console.log('Successfully indexed:', tab.url);
        } else {
          console.error('Failed to index:', tab.url, data.error);
        }
      })
      .catch(error => {
        console.error('Error indexing page:', error);
      });
    }
  }
});
