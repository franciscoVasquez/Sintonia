// Cifrado local con el PIN de cada miembro (WebCrypto: PBKDF2 + AES-GCM).
// En la versión de un solo dispositivo, las respuestas de la Matriz de Deseos
// se guardan cifradas: nadie puede ver las del otro sin su PIN.
// En AWS esto lo sustituye el backend (las respuestas nunca llegan al móvil del otro).

const enc = new TextEncoder()
const dec = new TextDecoder()

const b64 = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf as ArrayBuffer)))
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

export interface Sealed {
  salt: string
  iv: string
  data: string
}

async function keyFrom(pin: string, salt: Uint8Array) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: 150_000, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function seal(pin: string, value: unknown): Promise<Sealed> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await keyFrom(pin, salt)
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(value)))
  return { salt: b64(salt), iv: b64(iv), data: b64(data) }
}

/** Devuelve null si el PIN es incorrecto. */
export async function open<T>(pin: string, sealed: Sealed): Promise<T | null> {
  try {
    const key = await keyFrom(pin, unb64(sealed.salt))
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: unb64(sealed.iv) as BufferSource },
      key,
      unb64(sealed.data) as BufferSource,
    )
    return JSON.parse(dec.decode(plain)) as T
  } catch {
    return null
  }
}
