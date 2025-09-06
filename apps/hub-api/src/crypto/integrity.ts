import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { PassThrough } from 'node:stream'

/**
 * Calculate SHA-256 hash of a buffer
 */
export function sha256Hex(data: Buffer): string {
  return createHash('sha256').update(data).digest('hex')
}

/**
 * Calculate SHA-256 hash of a string
 */
export function sha256String(data: string): string {
  return createHash('sha256').update(data, 'utf8').digest('hex')
}

/**
 * Calculate SHA-256 hash of a file
 */
export async function sha256File(filePath: string): Promise<string> {
  const hash = createHash('sha256')
  const passThrough = new PassThrough()
  
  passThrough.on('data', (chunk) => {
    hash.update(chunk)
  })
  
  await pipeline(createReadStream(filePath), passThrough)
  return hash.digest('hex')
}

/**
 * Verify file integrity against expected hash
 */
export async function verifyFileIntegrity(
  filePath: string,
  expectedHash: string
): Promise<boolean> {
  try {
    const actualHash = await sha256File(filePath)
    return actualHash === expectedHash.replace('sha256-', '')
  } catch (error) {
    console.error(`Failed to verify file integrity: ${filePath}`, error)
    return false
  }
}

/**
 * Verify buffer integrity against expected hash
 */
export function verifyBufferIntegrity(
  buffer: Buffer,
  expectedHash: string
): boolean {
  const actualHash = sha256Hex(buffer)
  const cleanHash = expectedHash.replace('sha256-', '')
  return actualHash === cleanHash
}

/**
 * Create integrity hash with sha256- prefix
 */
export function createIntegrityHash(data: Buffer): string {
  return `sha256-${sha256Hex(data)}`
}

/**
 * Verify multiple files against their expected hashes
 */
export async function verifyManifestHashes(
  files: Record<string, Buffer>,
  hashes: Record<string, string>
): Promise<{ valid: boolean; errors: string[] }> {
  const errors: string[] = []
  
  for (const [filename, expectedHash] of Object.entries(hashes)) {
    const fileBuffer = files[filename]
    
    if (!fileBuffer) {
      errors.push(`Missing file: ${filename}`)
      continue
    }
    
    const isValid = verifyBufferIntegrity(fileBuffer, expectedHash)
    if (!isValid) {
      errors.push(`Hash mismatch for file: ${filename}`)
    }
  }
  
  return {
    valid: errors.length === 0,
    errors
  }
}

/**
 * Generate hashes for a set of files
 */
export function generateManifestHashes(
  files: Record<string, Buffer>
): Record<string, string> {
  const hashes: Record<string, string> = {}
  
  for (const [filename, buffer] of Object.entries(files)) {
    hashes[filename] = createIntegrityHash(buffer)
  }
  
  return hashes
}