import hashlib
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

def get_derived_key(secret_key: str) -> bytes:
    """Derives a 32-byte key using SHA-256 matching Node.js crypto implementation."""
    return hashlib.sha256(secret_key.encode('utf-8')).digest()

def decrypt_password(encrypted_hex: str, iv_hex: str, tag_hex: str, secret_key: str) -> str:
    """
    Decrypts AES-256-GCM encrypted passwords stored by AlphaSync web backend.
    Matches lib/crypto.ts decryptPassword() function.
    """
    try:
        key = get_derived_key(secret_key)
        aesgcm = AESGCM(key)
        
        iv = bytes.fromhex(iv_hex)
        ciphertext = bytes.fromhex(encrypted_hex) + bytes.fromhex(tag_hex)
        
        decrypted_bytes = aesgcm.decrypt(iv, ciphertext, None)
        return decrypted_bytes.decode('utf-8')
    except Exception as e:
        raise ValueError(f"Failed to decrypt MT5 credentials: {str(e)}")
