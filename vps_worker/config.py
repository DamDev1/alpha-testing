import os
from pathlib import Path
from dotenv import load_dotenv

# Search for .env in current folder, or fallback to project root .env.local
base_dir = Path(__file__).resolve().parent
load_dotenv(base_dir / '.env')
load_dotenv(base_dir.parent / '.env.local')

MONGODB_URI = os.getenv(
    'MONGODB_URI',
    'mongodb://localhost:27017/alphasync'
)

DATABASE_NAME = os.getenv('DATABASE_NAME', 'alphasync')

AES_ENCRYPTION_KEY = os.getenv(
    'AES_ENCRYPTION_KEY',
    '32_character_secret_key_1234567'
)

# Polling interval in seconds to check for new master trades
POLL_INTERVAL_SECONDS = float(os.getenv('POLL_INTERVAL_SECONDS', '1.5'))

# Path to local terminal64.exe on Google VPS (Leave None for default autodetect)
MT5_TERMINAL_PATH = os.getenv('MT5_TERMINAL_PATH', None)
