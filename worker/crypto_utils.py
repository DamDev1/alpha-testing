import hashlib
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

def get_derived_key(secret_str: str) -> bytes:
    """Matches getDerivedKey() in Next.js lib/crypto.ts using SHA-256."""
    return hashlib.sha256(secret_str.encode('utf-8')).digest()

def decrypt_password(encrypted_hex: str, iv_hex: str, tag_hex: str, secret_key: str) -> str:
    """
    Decrypts an AES-256-GCM encrypted string created by Node.js crypto.
    In Python AESGCM, the 16-byte authentication tag is appended to the ciphertext.
    """
    try:
        key = get_derived_key(secret_key)
        aesgcm = AESGCM(key)
        iv = bytes.fromhex(iv_hex)
        ciphertext_with_tag = bytes.fromhex(encrypted_hex) + bytes.fromhex(tag_hex)
        decrypted_bytes = aesgcm.decrypt(iv, ciphertext_with_tag, None)
        return decrypted_bytes.decode('utf-8')
    except Exception as e:
        raise ValueError(f"Failed to decrypt password: {str(e)}")

