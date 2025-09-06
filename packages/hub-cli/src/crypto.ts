import { ed25519 } from '@noble/ed25519'
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'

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
 * Load private key from file or hex string
 */
export async function loadPrivateKey(pathOrHex: string): Promise<string> {
  if (pathOrHex.length === 64 && /^[0-9a-f]+$/i.test(pathOrHex)) {
    // It's already a hex string
    return pathOrHex.toLowerCase()
  }
  
  try {
    const content = await readFile(pathOrHex, 'utf8')
    const hex = content.trim().replace(/^0x/, '')
    
    if (hex.length !== 64 || !/^[0-9a-f]+$/i.test(hex)) {
      throw new Error('Invalid private key format')
    }
    
    return hex.toLowerCase()
  } catch (error) {
    throw new Error(`Failed to load private key: ${error}`)
  }
}

/**
 * Load public key from file or hex string
 */
export async function loadPublicKey(pathOrHex: string): Promise<string> {
  if (pathOrHex.length === 64 && /^[0-9a-f]+$/i.test(pathOrHex)) {
    // It's already a hex string
    return pathOrHex.toLowerCase()
  }
  
  try {
    const content = await readFile(pathOrHex, 'utf8')
    const hex = content.trim().replace(/^0x/, '')
    
    if (hex.length !== 64 || !/^[0-9a-f]+$/i.test(hex)) {
      throw new Error('Invalid public key format')
    }
    
    return hex.toLowerCase()
  } catch (error) {
    throw new Error(`Failed to load public key: ${error}`)
  }
}

/**
 * Extract public key from private key
 */
export function getPublicKey(privateKeyHex: string): string {
  const privateKey = Buffer.from(privateKeyHex, 'hex')
  const publicKey = ed25519.getPublicKey(privateKey)
  return Buffer.from(publicKey).toString('hex')
}

/**
 * Canonicalize YAML content for consistent signing
 */
export function canonicalizeYaml(yamlContent: string): string {
  return yamlContent
    .split('\n')
    .map(line => line.trimEnd())
    .join('\n')
    .replace(/\n+$/, '\n')
}

/**
 * Sign a message with Ed25519 private key
 */
export async function signMessage(
  messageBytes: Uint8Array,
  privateKeyHex: string
): Promise<string> {
  const privateKey = Buffer.from(privateKeyHex, 'hex')
  const signature = await ed25519.sign(messageBytes, privateKey)
  return Buffer.from(signature).toString('hex')
}

/**
 * Verify an Ed25519 signature
 */
export function verifySignature(
  messageBytes: Uint8Array,
  signatureHex: string,
  publicKeyHex: string
): boolean {
  try {
    const signature = Buffer.from(signatureHex, 'hex')
    const publicKey = Buffer.from(publicKeyHex, 'hex')
    return ed25519.verify(signature, messageBytes, publicKey)
  } catch (error) {
    return false
  }
}

/**
 * Sign a manifest file
 */
export async function signManifest(
  manifestPath: string,
  privateKeyHex: string,
  outputPath?: string
): Promise<string> {
  const manifestContent = await readFile(manifestPath, 'utf8')
  const canonical = canonicalizeYaml(manifestContent)
  const messageBytes = new TextEncoder().encode(canonical)
  
  const signature = await signMessage(messageBytes, privateKeyHex)
  
  if (outputPath) {
    await writeFile(outputPath, signature)
  }
  
  return signature
}

/**
 * Verify a manifest signature
 */
export async function verifyManifest(
  manifestPath: string,
  signaturePath: string,
  publicKeyHex: string
): Promise<boolean> {
  try {
    const manifestContent = await readFile(manifestPath, 'utf8')
    const signatureHex = (await readFile(signaturePath, 'utf8')).trim()
    
    const canonical = canonicalizeYaml(manifestContent)
    const messageBytes = new TextEncoder().encode(canonical)
    
    return verifySignature(messageBytes, signatureHex, publicKeyHex)
  } catch (error) {
    return false
  }
}

/**
 * Calculate SHA-256 hash of a file
 */
export async function hashFile(filePath: string): Promise<string> {
  const content = await readFile(filePath)
  return createHash('sha256').update(content).digest('hex')
}

/**
 * Calculate SHA-256 hash with sha256- prefix
 */
export async function createIntegrityHash(filePath: string): Promise<string> {
  const hash = await hashFile(filePath)
  return `sha256-${hash}`
}