import os
import time
import uuid
import logging
import requests
from flask import Flask, request, jsonify, send_from_directory, Response, stream_with_context
from flask_cors import CORS
from flask_compress import Compress
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from dotenv import load_dotenv
import sqlite3
from werkzeug.security import generate_password_hash, check_password_hash
from flask import session, url_for, redirect
from authlib.integrations.flask_client import OAuth

# 1. Logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s [%(levelname)s] %(name)s: %(message)s')
logger = logging.getLogger("StyleBot-Backend")

# Load environment
load_dotenv(override=True)

app = Flask(__name__, static_folder=None)
app.secret_key = os.environ.get("FLASK_SECRET_KEY", "stylebot-secret-123")
Compress(app)
CORS(app, supports_credentials=True)

# --- SQLite Database Setup ---
DB_PATH = "stylebot.db"

def init_db():
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                password TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.commit()

init_db()

# --- OAuth Setup ---
oauth = OAuth(app)
google = oauth.register(
    name='google',
    client_id=os.environ.get('GOOGLE_CLIENT_ID'),
    client_secret=os.environ.get('GOOGLE_CLIENT_SECRET'),
    server_metadata_url='https://accounts.google.com/.well-known/openid-configuration',
    client_kwargs={'scope': 'openid email profile'}
)

limiter = Limiter(get_remote_address, app=app, default_limits=["60 per minute"], storage_uri="memory://")

GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest"

@app.before_request
def start_timer():
    request.start_time = time.time()
    request.id = str(uuid.uuid4())[:8]

@app.after_request
def log_request(response):
    if request.path.startswith('/api/'):
        duration = round(time.time() - request.start_time, 3)
        logger.info(f"({request.id}) {request.method} {request.path} - {response.status_code} ({duration}s)")
    return response

# --- API Routes ---

@app.route('/api/health')
def health():
    return jsonify({
        "status": "online", 
        "key_set": bool(os.getenv("GEMINI_API_KEY")),
        "logged_in": "user_id" in session
    })

# --- Auth Endpoints ---

@app.route('/api/auth/signup', methods=['POST'])
def signup():
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')
    
    if not username or not password:
        return jsonify({"error": "Username and password required"}), 400
    
    hashed_pw = generate_password_hash(password)
    
    try:
        with sqlite3.connect(DB_PATH) as conn:
            cursor = conn.cursor()
            cursor.execute("INSERT INTO users (username, password) VALUES (?, ?)", (username, hashed_pw))
            conn.commit()
            user_id = cursor.lastrowid
            session['user_id'] = user_id
            session['username'] = username
            return jsonify({"message": "User created successfully", "username": username}), 201
    except sqlite3.IntegrityError:
        return jsonify({"error": "Username already exists"}), 409
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/auth/login', methods=['POST'])
def login():
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')
    
    with sqlite3.connect(DB_PATH) as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT id, password FROM users WHERE username = ?", (username,))
        user = cursor.fetchone()
        
        if user and check_password_hash(user[1], password):
            session['user_id'] = user[0]
            session['username'] = username
            return jsonify({"message": "Logged in successfully", "username": username}), 200
        else:
            return jsonify({"error": "Invalid credentials"}), 401

@app.route('/api/auth/logout', methods=['POST'])
def logout():
    session.clear()
    return jsonify({"message": "Logged out"}), 200

@app.route('/api/auth/status', methods=['GET'])
def auth_status():
    if 'user_id' in session:
        return jsonify({"logged_in": True, "username": session['username']}), 200
    return jsonify({"logged_in": False}), 200

# --- Social Auth Routes ---

@app.route('/api/auth/google/login')
def google_login():
    if not os.environ.get('GOOGLE_CLIENT_ID'):
        return "Google OAuth not configured in .env", 400
    redirect_uri = url_for('google_auth', _external=True)
    return google.authorize_redirect(redirect_uri)

@app.route('/api/auth/google/callback')
def google_auth():
    token = google.authorize_access_token()
    user_info = token.get('userinfo')
    if user_info:
        username = user_info['email'] # Using email as username
        # Save or find user in DB here
        session['user_id'] = user_info['sub']
        session['username'] = user_info['name']
        return redirect('/') # Redirect to home/chat
    return "Login failed", 401

@app.route('/api/v1/chat', methods=['POST'])
def chat():
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        return jsonify({"error": {"message": "API Key not found in .env"}}), 500
    
    data = request.get_json(silent=True)
    url = f"{GEMINI_BASE_URL}:generateContent?key={api_key}"
    
    # Retry logic (3 attempts)
    for attempt in range(3):
        try:
            r = requests.post(url, json=data, timeout=60)
            return jsonify(r.json()), r.status_code
        except requests.exceptions.Timeout:
            if attempt == 2:
                return jsonify({"error": {"message": "AI Provider timed out after 60 seconds."}}), 504
            logger.warning(f"Timeout on attempt {attempt+1}, retrying...")
            time.sleep(1)
        except Exception as e:
            return jsonify({"error": {"message": str(e)}}), 500

@app.route('/api/v1/chat/stream', methods=['POST'])
def chat_stream():
    api_key = os.getenv("GEMINI_API_KEY")
    data = request.get_json(silent=True)
    url = f"{GEMINI_BASE_URL}:streamGenerateContent?alt=sse&key={api_key}"

    def generate():
        with requests.post(url, json=data, stream=True, timeout=30) as r:
            for line in r.iter_lines():
                if line: yield f"{line.decode('utf-8')}\n\n"
    return Response(stream_with_context(generate()), mimetype='text/event-stream')

# --- Static Routes ---

@app.route('/')
def index():
    return send_from_directory('.', 'index.html')

@app.route('/<path:path>')
def catch_all(path):
    return send_from_directory('.', path)

if __name__ == '__main__':
    from waitress import serve
    key = os.getenv("GEMINI_API_KEY")
    print(f"Server starting on http://localhost:5001")
    if key:
        print(f"API Key loaded: {key[:4]}...")
    else:
        print("WARNING: No API Key found!")
    serve(app, host='0.0.0.0', port=5001, threads=8)
