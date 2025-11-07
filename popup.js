const searchInput = document.getElementById('search-input');
const resultsDiv = document.getElementById('results');
const statsDiv = document.getElementById('stats');
const clearBtn = document.getElementById('clear-btn');
const indexBtn = document.getElementById('index-btn');
const insightsContent = document.getElementById('insights-content');

let searchTimeout;
let totalIndexedPages = 0;
let currentInsights = null;

// Initialize popup
document.addEventListener('DOMContentLoaded', () => {
  loadStats();
  searchInput.focus();
  setupTabs();
  loadInsights();
});

// Setup tab functionality
function setupTabs() {
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');
  
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.dataset.tab;
      
      // Update active tab button
      tabBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      // Update active tab content
      tabContents.forEach(content => content.classList.remove('active'));
      document.getElementById(`${targetTab}-tab`).classList.add('active');
      
      // Show/hide search elements based on active tab
      const searchElements = [
        document.querySelector('.search-container'),
        document.getElementById('results')
      ];
      
      searchElements.forEach(el => {
        if (targetTab === 'search') {
          el.style.display = 'block';
        } else {
          el.style.display = 'none';
        }
      });
      
      // Load insights when insights tab is activated
      if (targetTab === 'insights') {
        loadInsights();
      }
    });
  });
}

// Search functionality
searchInput.addEventListener('input', () => {
  const query = searchInput.value.trim();
  
  // Clear previous timeout
  if (searchTimeout) {
    clearTimeout(searchTimeout);
  }
  
  if (query.length > 2) {
    // Debounce search
    searchTimeout = setTimeout(() => {
      performSearch(query);
    }, 300);
  } else {
    showDefaultMessage();
  }
});

// Handle Enter key
searchInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    const query = searchInput.value.trim();
    if (query.length > 2) {
      performSearch(query);
    }
  }
});

// Clear highlights button
clearBtn.addEventListener('click', () => {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    chrome.tabs.sendMessage(tabs[0].id, { type: 'clear_highlights' });
  });
  clearBtn.textContent = '✓ Cleared';
  setTimeout(() => {
    clearBtn.textContent = 'Clear Highlights';
  }, 1500);
});

// Index current page button
indexBtn.addEventListener('click', () => {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const currentTab = tabs[0];
    
    console.log('Attempting to index URL:', currentTab.url);
    
    // Check if URL should be excluded
    const excludedPatterns = [
      'chrome://', 'chrome-extension://', 'moz-extension://',
      'mail.google.com', 'web.whatsapp.com', 'accounts.google.com',
      'about:', 'file:', 'data:'
    ];
    
    const isExcluded = excludedPatterns.some(pattern => 
      currentTab.url.includes(pattern)
    );
    
    if (isExcluded) {
      showStats('Cannot index this page (excluded site)', 'error');
      return;
    }

    // Check if URL is valid HTTP/HTTPS
    if (!currentTab.url.startsWith('http://') && !currentTab.url.startsWith('https://')) {
      showStats('Can only index HTTP/HTTPS pages', 'error');
      return;
    }
    
    indexBtn.textContent = 'Indexing...';
    indexBtn.disabled = true;
    
    chrome.runtime.sendMessage({
      type: 'manual_index',
      url: currentTab.url
    }, (response) => {
      console.log('Popup received response:', response);
      indexBtn.disabled = false;
      
      if (chrome.runtime.lastError) {
        console.error('Chrome runtime error:', chrome.runtime.lastError);
        indexBtn.textContent = '✗ Failed';
        showStats('Extension communication error', 'error');
        setTimeout(() => {
          indexBtn.textContent = 'Index Current Page';
        }, 2000);
        return;
      }
      
      if (response && response.success) {
        if (response.data && response.data.status === 'already_indexed') {
          indexBtn.textContent = '✓ Already Indexed';
          showStats(`Page already in index: ${currentTab.title}`, 'info');
        } else {
          indexBtn.textContent = '✓ Indexed';
          showStats(`Successfully indexed: ${currentTab.title}`, 'success');
        }
        setTimeout(() => {
          indexBtn.textContent = 'Index Current Page';
        }, 2000);
      } else {
        indexBtn.textContent = '✗ Failed';
        const errorMsg = response && response.error ? response.error : 'Failed to index page';
        console.error('Indexing failed:', errorMsg);
        showStats(errorMsg, 'error');
        setTimeout(() => {
          indexBtn.textContent = 'Index Current Page';
        }, 2000);
      }
    });
  });
});

function performSearch(query) {
  showLoading();
  
  chrome.runtime.sendMessage({ type: 'search', query }, (response) => {
    if (chrome.runtime.lastError) {
      showError('Search service unavailable. Make sure the backend is running.');
      return;
    }
    
    displayResults(response, query);
  });
}

function displayResults(results, query) {
  resultsDiv.innerHTML = '';
  
  if (!results || results.length === 0) {
    showNoResults(query);
    return;
  }
  
  // Update stats
  showStats(`Found ${results.length} result${results.length === 1 ? '' : 's'} for "${query}"`);
  
  results.forEach((result, index) => {
    const resultItem = document.createElement('div');
    resultItem.className = 'result-item';
    
    // Extract domain and title
    const url = new URL(result.url);
    const domain = url.hostname;
    const title = extractTitle(result.url) || domain;
    
    resultItem.innerHTML = `
      <div class="result-title">${escapeHtml(title)}</div>
      <div class="result-url">${escapeHtml(domain)}${url.pathname}</div>
      <div class="result-score">Similarity: ${(1 / (1 + result.distance)).toFixed(3)}</div>
    `;
    
    resultItem.addEventListener('click', () => {
      // Highlight the clicked result
      resultItem.style.background = '#e3f2fd';
      
      // Send message to open and highlight
      chrome.runtime.sendMessage({ 
        type: 'open_and_highlight', 
        url: result.url, 
        query: query 
      });
      
      // Close popup after a short delay
      setTimeout(() => {
        window.close();
      }, 500);
    });
    
    resultsDiv.appendChild(resultItem);
  });
}

function showLoading() {
  resultsDiv.innerHTML = '<div class="loading">🔍 Searching...</div>';
}

function showNoResults(query) {
  resultsDiv.innerHTML = `
    <div class="no-results">
      <div style="font-size: 24px; margin-bottom: 8px;">🤔</div>
      <div>No results found for "<strong>${escapeHtml(query)}</strong>"</div>
      <div style="font-size: 12px; margin-top: 8px; opacity: 0.7;">
        Try different keywords or visit more pages to build your index
      </div>
    </div>
  `;
}

function showDefaultMessage() {
  resultsDiv.innerHTML = `
    <div class="no-results">
      <div style="font-size: 24px; margin-bottom: 8px;">🔍</div>
      <div>Start typing to search through your indexed pages...</div>
    </div>
  `;
}

function showError(message) {
  resultsDiv.innerHTML = `
    <div class="no-results">
      <div style="font-size: 24px; margin-bottom: 8px;">⚠️</div>
      <div style="color: #d93025;">${escapeHtml(message)}</div>
    </div>
  `;
}

function showStats(message, type = 'info') {
  const colors = {
    info: '#4CAF50',
    error: '#f44336',
    success: '#4CAF50'
  };
  
  statsDiv.textContent = message;
  statsDiv.style.background = `rgba(${type === 'error' ? '244, 67, 54' : '76, 175, 80'}, 0.2)`;
  
  if (type === 'info') {
    setTimeout(() => {
      loadStats();
    }, 3000);
  }
}

function loadStats() {
  // Get basic stats
  chrome.runtime.sendMessage({ type: 'get_stats' }, (response) => {
    if (response) {
      totalIndexedPages = response.totalPages || 0;
      statsDiv.textContent = `${totalIndexedPages} pages indexed • Ready to search`;
      statsDiv.style.background = 'rgba(255,255,255,0.2)';
    } else {
      statsDiv.textContent = 'Backend service unavailable';
      statsDiv.style.background = 'rgba(244, 67, 54, 0.2)';
    }
  });
}

function extractTitle(url) {
  // Simple title extraction from URL
  try {
    const urlObj = new URL(url);
    const pathParts = urlObj.pathname.split('/').filter(part => part);
    if (pathParts.length > 0) {
      return pathParts[pathParts.length - 1]
        .replace(/[-_]/g, ' ')
        .replace(/\.[^.]*$/, '') // Remove file extension
        .replace(/\b\w/g, l => l.toUpperCase()); // Title case
    }
    return urlObj.hostname;
  } catch {
    return url;
  }
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Load and display insights
function loadInsights() {
  insightsContent.innerHTML = '<div class="loading">🧠 Analyzing your browsing patterns...</div>';
  
  // Get insights from background script
  chrome.runtime.sendMessage({ type: 'get_insights' }, (response) => {
    if (chrome.runtime.lastError || !response) {
      showInsightsError('Unable to load insights. Browse more pages to generate insights.');
      return;
    }
    
    displayInsights(response);
  });
}

// Display insights in the UI
function displayInsights(data) {
  if (!data.insights || data.insights.length === 0) {
    insightsContent.innerHTML = `
      <div class="no-results">
        <div style="font-size: 24px; margin-bottom: 8px;">🌱</div>
        <div><strong>Building your insights...</strong></div>
        <div style="font-size: 12px; margin-top: 8px; opacity: 0.7;">
          Visit more pages to generate personalized browsing insights
        </div>
      </div>
    `;
    return;
  }
  
  let html = '';
  
  // Statistics grid
  if (data.stats) {
    html += `
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-number">${data.stats.totalPages || 0}</div>
          <div class="stat-label">Pages Visited</div>
        </div>
        <div class="stat-card">
          <div class="stat-number">${data.stats.uniqueDomains || 0}</div>
          <div class="stat-label">Unique Sites</div>
        </div>
      </div>
    `;
  }
  
  // Insights
  data.insights.forEach(insight => {
    html += `
      <div class="insight-item">
        <div class="insight-title">
          <span>${insight.icon}</span>
          <span>${escapeHtml(insight.title)}</span>
        </div>
        <div class="insight-description">
          ${escapeHtml(insight.description)}
        </div>
      </div>
    `;
  });
  
  // Top topics
  if (data.stats && data.stats.topTopics && data.stats.topTopics.length > 0) {
    html += `
      <div class="insight-item">
        <div class="insight-title">
          <span>🏷️</span>
          <span>Your Top Topics</span>
        </div>
        <div class="topics-list">
          ${data.stats.topTopics.slice(0, 8).map(([topic, count]) => 
            `<span class="topic-tag">${escapeHtml(topic)} (${count})</span>`
          ).join('')}
        </div>
      </div>
    `;
  }
  
  // Top domains
  if (data.stats && data.stats.topDomains && data.stats.topDomains.length > 0) {
    html += `
      <div class="insight-item">
        <div class="insight-title">
          <span>🌐</span>
          <span>Frequently Visited Sites</span>
        </div>
        <div class="insight-description">
          ${data.stats.topDomains.slice(0, 5).map(([domain, count]) => 
            `${escapeHtml(domain)} (${count} visits)`
          ).join(', ')}
        </div>
      </div>
    `;
  }
  
  insightsContent.innerHTML = html;
}

// Show insights error
function showInsightsError(message) {
  insightsContent.innerHTML = `
    <div class="no-results">
      <div style="font-size: 24px; margin-bottom: 8px;">⚠️</div>
      <div style="color: #d93025;">${escapeHtml(message)}</div>
    </div>
  `;
}
