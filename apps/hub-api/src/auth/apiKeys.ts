import { randomBytes, createHash } from 'node:crypto'
import { prisma } from '../db/prisma'

export interface CreateApiKeyOptions {
  name: string
  maintainerId: string
  permissions: string[]
  expiresInDays?: number
}

export interface ApiKeyResult {
  id: string
  name: string
  key: string // Only returned once during creation
  prefix: string
  permissions: string[]
  expiresAt?: Date
}

/**
 * Generate a secure API key
 */
export function generateApiKey(): { key: string; prefix: string; hash: string } {
  const key = `hub_${randomBytes(32).toString('hex')}`
  const prefix = key.substring(0, 12) // "hub_" + 8 chars
  const hash = createHash('sha256').update(key).digest('hex')
  
  return { key, prefix, hash }
}

/**
 * Create a new API key
 */
export async function createApiKey(options: CreateApiKeyOptions): Promise<ApiKeyResult> {
  const { key, prefix, hash } = generateApiKey()
  
  const expiresAt = options.expiresInDays
    ? new Date(Date.now() + options.expiresInDays * 24 * 60 * 60 * 1000)
    : undefined

  const apiKey = await prisma.apiKey.create({
    data: {
      name: options.name,
      keyHash: hash,
      prefix,
      maintainerId: options.maintainerId,
      permissions: options.permissions,
      expiresAt,
    },
  })

  return {
    id: apiKey.id,
    name: apiKey.name,
    key, // Only returned during creation
    prefix: apiKey.prefix,
    permissions: apiKey.permissions,
    expiresAt: apiKey.expiresAt || undefined,
  }
}

/**
 * Verify an API key and return maintainer info
 */
export async function verifyApiKey(key: string): Promise<{
  valid: boolean
  maintainer?: any
  permissions?: string[]
  apiKeyId?: string
}> {
  try {
    const hash = createHash('sha256').update(key).digest('hex')
    
    const apiKey = await prisma.apiKey.findUnique({
      where: { keyHash: hash },
      include: { maintainer: true },
    })

    if (!apiKey) {
      return { valid: false }
    }

    // Check expiration
    if (apiKey.expiresAt && apiKey.expiresAt < new Date()) {
      return { valid: false }
    }

    // Update last used timestamp
    await prisma.apiKey.update({
      where: { id: apiKey.id },
      data: { lastUsedAt: new Date() },
    })

    return {
      valid: true,
      maintainer: apiKey.maintainer,
      permissions: apiKey.permissions,
      apiKeyId: apiKey.id,
    }
  } catch (error) {
    console.error('API key verification failed:', error)
    return { valid: false }
  }
}

/**
 * List API keys for a maintainer (excluding the actual key)
 */
export async function listApiKeys(maintainerId: string) {
  return prisma.apiKey.findMany({
    where: { maintainerId },
    select: {
      id: true,
      name: true,
      prefix: true,
      permissions: true,
      lastUsedAt: true,
      expiresAt: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' },
  })
}

/**
 * Revoke an API key
 */
export async function revokeApiKey(keyId: string, maintainerId: string): Promise<boolean> {
  try {
    await prisma.apiKey.delete({
      where: {
        id: keyId,
        maintainerId, // Ensure the key belongs to the maintainer
      },
    })
    return true
  } catch (error) {
    return false
  }
}

/**
 * Check if API key has specific permission
 */
export function hasPermission(permissions: string[], required: string): boolean {
  return permissions.includes('*') || permissions.includes(required)
}