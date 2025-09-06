import { prisma } from '../db/prisma'
import { verifyManifest } from '../crypto/sign'
import { verifyManifestHashes } from '../crypto/integrity'
import { ManifestSchema, type Manifest, PersonaSchema, PolicySchema, ToolsSchema } from '@hub/types'
import YAML from 'yaml'
import archiver from 'archiver'
import { Readable } from 'node:stream'

export interface BundleFiles {
  'manifest.yml': Buffer
  'manifest.sig': Buffer
  'persona.json': Buffer
  'policy.json': Buffer
  'tools.json': Buffer
  'pack.sqlite'?: Buffer
  'eval.zip'?: Buffer
}

export interface ValidatedBundle {
  manifest: Manifest
  files: BundleFiles
  maintainerId: string
}

/**
 * Validate and ingest a new bundle
 */
export async function ingestBundle(
  files: BundleFiles,
  maintainerId: string
): Promise<{ success: boolean; versionId?: string; errors: string[] }> {
  const errors: string[] = []

  try {
    // Parse manifest
    const manifestYaml = files['manifest.yml'].toString('utf8')
    const manifestSig = files['manifest.sig'].toString('hex')
    
    let manifest: Manifest
    try {
      const parsed = YAML.parse(manifestYaml)
      manifest = ManifestSchema.parse(parsed)
    } catch (error) {
      errors.push(`Invalid manifest: ${error}`)
      return { success: false, errors }
    }

    // Get maintainer and verify signature
    const maintainer = await prisma.maintainer.findUnique({
      where: { id: maintainerId },
    })

    if (!maintainer) {
      errors.push('Maintainer not found')
      return { success: false, errors }
    }

    const signatureValid = verifyManifest(manifestYaml, manifestSig, maintainer.pubKey)
    if (!signatureValid) {
      errors.push('Invalid manifest signature')
      return { success: false, errors }
    }

    // Verify file hashes
    const fileBuffers = Object.fromEntries(
      Object.entries(files).map(([name, buffer]) => [name.replace(/\.(yml|sig)$/, ''), buffer])
    )
    
    const { valid: hashesValid, errors: hashErrors } = await verifyManifestHashes(
      fileBuffers,
      manifest.hashes
    )

    if (!hashesValid) {
      errors.push(...hashErrors)
      return { success: false, errors }
    }

    // Validate JSON files
    try {
      PersonaSchema.parse(JSON.parse(files['persona.json'].toString('utf8')))
    } catch (error) {
      errors.push(`Invalid persona.json: ${error}`)
    }

    try {
      PolicySchema.parse(JSON.parse(files['policy.json'].toString('utf8')))
    } catch (error) {
      errors.push(`Invalid policy.json: ${error}`)
    }

    try {
      ToolsSchema.parse(JSON.parse(files['tools.json'].toString('utf8')))
    } catch (error) {
      errors.push(`Invalid tools.json: ${error}`)
    }

    if (errors.length > 0) {
      return { success: false, errors }
    }

    // Check maintainer permissions for this agent
    const existingAgent = await prisma.agent.findUnique({
      where: { id: manifest.id },
      include: { maintainers: true },
    })

    if (existingAgent) {
      const hasPerm = existingAgent.maintainers.some(
        m => m.maintainerId === maintainerId && ['owner', 'collaborator'].includes(m.role)
      )
      if (!hasPerm) {
        errors.push('Not authorized to publish this agent')
        return { success: false, errors }
      }
    }

    // Store bundle in database
    const versionId = `${manifest.id}@${manifest.version}`
    
    await prisma.$transaction(async (tx) => {
      // Upsert agent
      await tx.agent.upsert({
        where: { id: manifest.id },
        update: { 
          displayName: manifest.name,
          summary: manifest.summary,
          updatedAt: new Date(),
        },
        create: {
          id: manifest.id,
          displayName: manifest.name,
          summary: manifest.summary,
          tags: [], // Could extract from manifest or files
        },
      })

      // Create version
      await tx.agentVersion.create({
        data: {
          id: versionId,
          agentId: manifest.id,
          version: manifest.version,
          channel: manifest.channel,
          manifestYaml,
          manifestSig,
          personaJson: files['persona.json'].toString('utf8'),
          policyJson: files['policy.json'].toString('utf8'),
          toolsJson: files['tools.json'].toString('utf8'),
          packUrl: files['pack.sqlite'] ? await storePackFile(versionId, files['pack.sqlite']) : null,
        },
      })

      // Link maintainer if new agent
      if (!existingAgent) {
        await tx.maintainerOnAgent.create({
          data: {
            maintainerId,
            agentId: manifest.id,
            role: 'owner',
          },
        })
      }
    })

    return { success: true, versionId, errors: [] }

  } catch (error) {
    console.error('Bundle ingestion failed:', error)
    errors.push(`Internal error: ${error}`)
    return { success: false, errors }
  }
}

/**
 * Get bundle as downloadable stream
 */
export async function getBundleStream(agentId: string, version: string): Promise<Readable | null> {
  const agentVersion = await prisma.agentVersion.findUnique({
    where: { id: `${agentId}@${version}` },
  })

  if (!agentVersion) {
    return null
  }

  // Create zip stream
  const archive = archiver('zip', { zlib: { level: 9 } })
  
  // Add manifest files
  archive.append(agentVersion.manifestYaml, { name: 'manifest.yml' })
  archive.append(Buffer.from(agentVersion.manifestSig, 'hex'), { name: 'manifest.sig' })
  
  // Add bundle files
  archive.append(agentVersion.personaJson, { name: 'persona.json' })
  archive.append(agentVersion.policyJson, { name: 'policy.json' })
  archive.append(agentVersion.toolsJson, { name: 'tools.json' })
  
  // Add pack file if exists
  if (agentVersion.packUrl) {
    const packData = await getPackFile(agentVersion.packUrl)
    if (packData) {
      archive.append(packData, { name: 'pack.sqlite' })
    }
  }

  archive.finalize()
  return archive
}

/**
 * Store pack file in object storage (stub implementation)
 */
async function storePackFile(versionId: string, data: Buffer): Promise<string> {
  // TODO: Implement actual S3/MinIO storage
  // For now, return a placeholder URL
  return `storage://${versionId}/pack.sqlite`
}

/**
 * Retrieve pack file from storage (stub implementation)
 */
async function getPackFile(url: string): Promise<Buffer | null> {
  // TODO: Implement actual S3/MinIO retrieval
  // For now, return null
  return null
}