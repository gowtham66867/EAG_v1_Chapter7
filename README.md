# 🔍 Semantic Web Search Chrome Extension

A powerful Chrome extension that automatically indexes web pages you visit and enables semantic search with intelligent highlighting. Built with FAISS vector search and sentence transformers for accurate content retrieval.

## ✨ Features

### Core Functionality (1000 Points)
- **🤖 Automatic Indexing**: Automatically indexes web pages as you browse (excludes confidential sites)
- **🔍 Semantic Search**: Search through your browsing history using natural language queries
- **🎯 Smart Highlighting**: Opens search results and highlights relevant content on the page
- **🛡️ Privacy Protection**: Automatically excludes sensitive sites (Gmail, WhatsApp, banking, etc.)
- **⚡ Real-time Processing**: Uses sentence transformers for embedding generation
- **📊 FAISS Integration**: Efficient vector similarity search with FAISS index

### Enhanced Features
- **🎨 Modern UI**: Beautiful, responsive popup interface with gradient design
- **📈 Live Stats**: Shows number of indexed pages and search results
- **🔄 Manual Indexing**: Option to manually index current page
- **🧹 Highlight Management**: Clear highlights with one click
- **⚠️ Smart Exclusions**: Comprehensive list of confidential sites to skip
- **🔔 Visual Feedback**: Notifications and animations for better UX

## 🚀 Installation & Setup

### Prerequisites
1. **Python 3.9+** with virtual environment
2. **Chrome Browser** (or Chromium-based browser)
3. **Flask Backend** (included in this project)

### Step 1: Backend Setup
```bash
# Navigate to project directory
cd /Users/gowtham/Downloads/EAG/Assignment7

# Activate virtual environment
source venv/bin/activate

# Install dependencies (if not already installed)
pip install -r requirements.txt

# Start the Flask backend
python indexer.py
```

The backend will start on `http://127.0.0.1:5002`

### Step 2: Chrome Extension Installation
1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" (toggle in top right)
3. Click "Load unpacked"
4. Select the project directory: `/Users/gowtham/Downloads/EAG/Assignment7`
5. The extension should now appear in your extensions list

### Step 3: Verification
1. Click the extension icon in Chrome toolbar
2. You should see the "Semantic Search" popup
3. The status should show "Ready to search your indexed pages"

## 📖 Usage Guide

### Automatic Indexing
- Simply browse the web normally
- The extension automatically indexes pages after they load (2-second delay)
- Excluded sites are skipped automatically
- Check console logs to see indexing activity

### Manual Search
1. Click the extension icon
2. Type your search query (minimum 3 characters)
3. Results appear with similarity scores
4. Click any result to open the page with highlights

### Manual Indexing
1. Navigate to any web page
2. Click the extension icon
3. Click "Index Current Page" button
4. Wait for confirmation message

### Clearing Highlights
1. Click the extension icon
2. Click "Clear Highlights" button
3. All highlights on current page will be removed

## 🛡️ Privacy & Security

### Excluded Sites
The extension automatically skips these types of sites:
- **Email**: Gmail, Yahoo Mail, Outlook
- **Messaging**: WhatsApp Web, Messenger, Slack, Discord, Teams
- **Financial**: Banking sites, PayPal, Stripe
- **Authentication**: Login pages, account management
- **System**: Chrome internal pages, extension pages

### Security Measures
- **No API Key Exposure**: OpenAI API key moved to environment variable
- **Local Processing**: All indexing happens locally
- **No Data Transmission**: Content stays on your machine
- **Secure Exclusions**: Comprehensive filtering of sensitive sites

## 🔧 Technical Architecture

### Components
1. **Content Script** (`content.js`): Page content extraction and highlighting
2. **Background Script** (`background.js`): API communication and tab management
3. **Popup Interface** (`popup.html/js`): User interface and search functionality
4. **Flask Backend** (`indexer.py`): FAISS indexing and semantic search

### Data Flow
```
Web Page → Content Script → Background Script → Flask API → FAISS Index
                                                     ↓
Search Query → Popup → Background Script → Flask API → Vector Search → Results
                                                     ↓
Result Click → Background Script → Content Script → Highlighting
```

### Technologies Used
- **Frontend**: HTML5, CSS3, JavaScript (ES6+)
- **Backend**: Python Flask, FAISS, Sentence Transformers
- **ML Models**: all-MiniLM-L6-v2 (384-dimensional embeddings)
- **Vector Search**: FAISS IndexFlatL2
- **Browser APIs**: Chrome Extensions Manifest V3

## 🎨 UI Features

### Modern Design
- Gradient background with glass-morphism effects
- Smooth animations and transitions
- Responsive layout with custom scrollbars
- Visual feedback for all interactions

### Smart Highlighting
- Yellow highlights with rounded corners
- Pulsing animation for first match
- Smooth scrolling to highlighted content
- Temporary notifications with slide-in effects

## 🔍 Search Algorithm

### Embedding Generation
- Uses `all-MiniLM-L6-v2` sentence transformer
- Generates 384-dimensional embeddings
- Processes both page content and search queries

### Similarity Search
- FAISS L2 distance calculation
- Returns top 5 most similar results
- Converts distance to similarity score: `1 / (1 + distance)`

### Content Extraction
- Prioritizes main content areas (`<main>`, `<article>`)
- Removes navigation, headers, footers
- Filters out script and style content
- Fallback to full body text if needed

## 🚀 Bonus Innovation Ideas (1000 Points)

Here are some innovative extensions to the basic functionality:

### 1. 🧠 Contextual Knowledge Graph
- Build relationships between visited pages
- Show related content suggestions
- Create topic clusters from browsing history
- Visual graph interface for content exploration

### 2. 📊 Smart Analytics Dashboard
- Browsing pattern analysis
- Time-based content trends
- Personal knowledge base insights
- Export functionality for research

### 3. 🤝 Collaborative Search
- Share anonymized search indices with team
- Collaborative knowledge building
- Team browsing insights
- Shared bookmark collections

### 4. 🎯 AI-Powered Recommendations
- Suggest related content based on current page
- Predict next pages of interest
- Content gap analysis
- Learning path recommendations

### 5. 📱 Cross-Device Sync
- Sync index across multiple devices
- Cloud-based vector storage
- Mobile companion app
- Unified search experience

## 🐛 Troubleshooting

### Common Issues

**Backend Not Running**
```bash
# Check if Flask is running
curl http://127.0.0.1:5002/

# Restart backend
source venv/bin/activate
python indexer.py
```

**Extension Not Loading**
1. Check Chrome extensions page for errors
2. Reload the extension
3. Check browser console for JavaScript errors

**Search Not Working**
1. Verify backend is running on port 5002
2. Check network connectivity
3. Try manual indexing first

**No Results Found**
1. Visit more pages to build index
2. Try different search terms
3. Check if pages were excluded

### Debug Mode
Enable debug logging in browser console:
```javascript
// In browser console
localStorage.setItem('debug', 'true');
```

## 📝 Development Notes

### File Structure
```
├── manifest.json          # Extension configuration
├── popup.html             # Main UI interface
├── popup.js               # UI logic and search
├── content.js             # Page content and highlighting
├── background.js          # API communication
├── indexer.py             # Flask backend
├── requirements.txt       # Python dependencies
└── README.md              # This file
```

### API Endpoints
- `GET /` - Health check
- `POST /index` - Index a URL
- `POST /search` - Search indexed content
- `POST /analyze` - OpenAI analysis (requires API key)

### Extension Permissions
- `activeTab` - Access current tab content
- `storage` - Store extension data
- `tabs` - Monitor tab changes
- `scripting` - Inject content scripts
- `<all_urls>` - Access all websites

## 🎉 Success Metrics

### Core Requirements ✅
- [x] Automatic page indexing
- [x] FAISS vector search
- [x] Semantic search functionality
- [x] Content highlighting
- [x] Confidential site filtering
- [x] Chrome extension interface

### Enhanced Features ✅
- [x] Modern, responsive UI
- [x] Real-time search with debouncing
- [x] Manual indexing option
- [x] Highlight management
- [x] Visual feedback and animations
- [x] Comprehensive error handling
- [x] Privacy and security measures

## 🔮 Future Enhancements

1. **Offline Support**: IndexedDB for offline search
2. **Export/Import**: Backup and restore indices
3. **Advanced Filters**: Date, domain, content type filters
4. **Keyboard Shortcuts**: Quick search hotkeys
5. **Integration**: Connect with note-taking apps
6. **Mobile Support**: Progressive Web App version

---

**Built with ❤️ for semantic web search and knowledge discovery**

*This extension demonstrates the power of combining modern web technologies with AI/ML for enhanced browsing experiences.*
