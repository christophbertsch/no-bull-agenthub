import { ed25519 } from '@noble/ed25519'
import { createHash } from 'node:crypto'

/**
 * Verify an Ed25519 signature against a message
 */
export function verifyEd25519(
  messageBytes: Uint8Array,
  signatureHex: string,
  publicKeyHex: string
): boolean {
  try {
    const signature = Buffer.from(signatureHex, 'hex')
    const publicKey = Buffer.from(publicKeyHex, 'hex')
    
    return ed25519.verify(signature, messageBytes, publicKey)
  } catch (error) {
    console.error('Ed25519 verification failed:', error)
    return false
  }
}

/**
 * Sign a message with Ed25519 private key
 */
export async function signEd25519(
  messageBytes: Uint8Array,
  privateKeyHex: string
): Promise<string> {
  const privateKey = Buffer.from(privateKeyHex, 'hex')
  const signature = await ed25519.sign(messageBytes, privateKey)
  return Buffer.from(signature).toString('hex')
}

/**
 * Generate a new Ed25519 key pair
 */
export function generateKeyPair(): { privateKey: string; publicKey: string } {
  const privateKey = ed25519.utils.randomPrivateKey()
  const publicKey = ed25519.getPublicKey(privateKey)
  
  return {
    privateKey: Buffer.from(privateKey).toString('hex'),
    publicKey: Buffer.from(publicKey).toString('hex'),
  }
}

/**
 * Canonicalize YAML content for consistent signing
 * This ensures the same YAML content always produces the same signature
 */
export function canonicalizeYaml(yamlContent: string): string {
  // Remove trailing whitespace and ensure consistent line endings
  return yamlContent
    .split('\n')
    .map(line => line.trimEnd())
    .join('\n')
    .replace(/\n+$/, '\n') // Single trailing newline
}

/**
 * Create a signature over canonicalized manifest YAML
 */
export async function signManifest(
  manifestYaml: string,
  privateKeyHex: string
): Promise<string> {
  const canonical = canonicalizeYaml(manifestYaml)
  const messageBytes = new TextEncoder().encode(canonical)
  return signEd25519(messageBytes, privateKeyHex)
}

/**
 * Verify a manifest signature
 */
export function verifyManifest(
  manifestYaml: string,
  signatureHex: string,
  publicKeyHex: string
): boolean {
  const canonical = canonicalizeYaml(manifestYaml)
  const messageBytes = new TextEncoder().encode(canonical)
  return verifyEd25519(messageBytes, signatureHex, publicKeyHex)
}

/**
 * Extract public key from private key
 */
export function getPublicKey(privateKeyHex: string): string {
  const privateKey = Buffer.from(privateKeyHex, 'hex')
  const publicKey = ed25519.getPublicKey(privateKey)
  return Buffer.from(publicKey).toString('hex')
}