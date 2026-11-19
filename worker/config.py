import os
from pathlib import Path
from dotenv import load_dotenv

base_dir = Path(__file__).resolve().parent
load_dotenv(base_dir / '.env')
load_dotenv(base_dir.parent / '.env.local')

MONGODB_URI = os.getenv('MONGODB_URI', 'mongodb://localhost:27017/alphasync')
DATABASE_NAME = os.getenv('DATABASE_NAME', 'alphasync')
AES_ENCRYPTION_KEY = os.getenv('AES_ENCRYPTION_KEY', '32_character_secret_key_1234567')
POLL_INTERVAL_SECONDS = float(os.getenv('POLL_INTERVAL_SECONDS', '1.5'))
MT5_TERMINAL_PATH = os.getenv('MT5_TERMINAL_PATH', None)
PORT = int(os.getenv('PORT', 8009))
WORKER_API_KEY = os.getenv('WORKER_API_KEY', '')
ALLOW_DEMO_ACCOUNTS = os.getenv('ALLOW_DEMO_MT5', 'true').strip().lower() in ('1', 'true', 'yes', 'on')

