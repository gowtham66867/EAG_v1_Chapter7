from flask import Flask, request, jsonify
from flask_cors import CORS
import faiss
import logging
from sentence_transformers import SentenceTransformer
import requests
from bs4 import BeautifulSoup
import numpy as np
import os
import atexit
import openai

# --- OpenAI Configuration ---
openai.api_key = os.getenv('OPENAI_API_KEY')  # Load from environment variable for security

# Setup logging
logging.basicConfig(level=logging.INFO)

app = Flask(__name__)
CORS(app)

# --- Globals ---
d = 384  # Dimension of embeddings
index_file = "faiss_index.bin"
urls_file = "urls.txt"
model = None
index = None
urls = []

def load_model():
    """Loads the sentence transformer model."""
    global model
    logging.info("Loading sentence transformer model...")
    try:
        model = SentenceTransformer('all-MiniLM-L6-v2')
        logging.info("Model loaded successfully.")
    except Exception as e:
        logging.error(f"Fatal error: Failed to load model: {e}")

def load_index():
    """Loads the FAISS index and URLs from disk."""
    global index, urls
    if os.path.exists(index_file):
        logging.info(f"Loading existing FAISS index from {index_file}.")
        index = faiss.read_index(index_file)
        if os.path.exists(urls_file):
            with open(urls_file, "r") as f:
                urls = [line.strip() for line in f.readlines()]
            logging.info(f"Loaded {len(urls)} URLs.")
    else:
        logging.info("Creating new FAISS index.")
        index = faiss.IndexFlatL2(d)

def save_index():
    """Saves the FAISS index and URLs to disk."""
    global index, urls
    if index and len(urls) > 0:
        faiss.write_index(index, index_file)
        with open(urls_file, "w") as f:
            for url in urls:
                f.write(f"{url}\n")
        logging.info(f"Saved FAISS index with {len(urls)} URLs to disk.")

def save_data_on_exit():
    """Saves the FAISS index and URLs to disk on application exit."""
    global index, urls
    if index is not None and urls:
        logging.info("Saving FAISS index and URLs before exiting...")
        try:
            faiss.write_index(index, index_file)
            with open(urls_file, "w") as f:
                f.write('\n'.join(urls))
            logging.info("FAISS index and URLs file saved successfully.")
        except Exception as e:
            logging.error(f"Error saving data on exit: {e}")

@app.route('/', methods=['GET'])
def health_check():
    return jsonify({'status': 'Server is running', 'model_loaded': model is not None})

@app.route('/index', methods=['POST'])
def index_page():
    if not model or not index:
        return jsonify({'error': 'Server is not ready (model or index not loaded)'}), 503

    data = request.get_json()
    url = data.get('url')
    content = data.get('content')  # Allow content to be passed directly
    
    if not url:
        logging.warning("Index request received without URL.")
        return jsonify({'error': 'URL is required'}), 400

    if url in urls:
        logging.info(f"URL {url} is already indexed.")
        return jsonify({'status': 'already_indexed', 'url': url})

    logging.info(f"Indexing URL: {url}")
    try:
        # If content is provided directly (from content script), use it
        if content:
            text = content
            logging.info(f"Using provided content ({len(text)} chars)")
        else:
            # Fallback to fetching the page
            headers = {
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.5',
                'Accept-Encoding': 'gzip, deflate',
                'Connection': 'keep-alive',
            }
            response = requests.get(url, headers=headers, timeout=10)
            response.raise_for_status()
            soup = BeautifulSoup(response.content, 'html.parser')
            text = soup.get_text(separator=' ', strip=True)
        
        if not text:
            logging.warning(f"No text content found at {url}")
            return jsonify({'error': 'Could not extract text from URL'}), 400

        logging.info(f"Encoding text ({len(text)} chars) to embedding...")
        embedding = model.encode([text])
        index.add(embedding.astype('float32'))
        urls.append(url)
        logging.info("Added embedding to FAISS index.")
        
        # Save index and URLs to disk
        save_index()
        logging.info("Saved index and URLs to disk.")

        return jsonify({'status': 'success', 'indexed_url': url})

    except Exception as e:
        logging.error(f"An error occurred during indexing for {url}: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/save', methods=['POST'])
def save_index_endpoint():
    """Manual endpoint to save the FAISS index and URLs."""
    try:
        save_index()
        return jsonify({'status': 'success', 'message': f'Saved {len(urls)} URLs to disk'})
    except Exception as e:
        logging.error(f"Error saving index: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/analyze', methods=['POST'])
def analyze_content():
    data = request.get_json()
    text = data.get('text')

    if not text:
        return jsonify({'error': 'Text is required'}), 400

    try:
        response = openai.ChatCompletion.create(
            model="gpt-3.5-turbo",
            messages=[
                {
                    "role": "system",
                    "content": "You are a critical thinking assistant. Analyze the following text and provide a concise summary, identify the main arguments, and generate thoughtful counter-arguments. Return the analysis in JSON format with the keys 'summary', 'main_arguments', and 'counter_arguments'."
                },
                {
                    "role": "user",
                    "content": text
                }
            ]
        )
        analysis = response.choices[0].message['content']
        return jsonify(analysis)

    except Exception as e:
        logging.error(f"Error during analysis: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/search', methods=['POST'])
def search_index():
    if not model or not index:
        return jsonify({'error': 'Server is not ready (model or index not loaded)'}), 503

    data = request.get_json()
    query = data.get('query')
    if not query:
        logging.warning("Search request received without query.")
        return jsonify({'error': 'Query is required'}), 400

    logging.info(f"Searching for query: '{query}'")
    try:
        query_embedding = model.encode([query])
        k = 5
        distances, indices = index.search(query_embedding.astype('float32'), k)
        
        results = []
        for i in range(len(indices[0])):
            idx = indices[0][i]
            if idx != -1 and idx < len(urls):
                results.append({'url': urls[idx], 'distance': float(distances[0][i])})
        
        logging.info(f"Found {len(results)} results.")
        return jsonify(results)

    except Exception as e:
        logging.error(f"An error occurred during search: {e}")
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    load_model()
    load_index()
    atexit.register(save_data_on_exit)  # Register save function to be called on exit
    app.run(port=5002, debug=False) # Set debug=False for cleaner logs
