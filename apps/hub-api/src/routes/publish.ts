import type { FastifyInstance } from 'fastify'
import { verifyApiKey } from '../auth/apiKeys'
import { ingestBundle } from '../services/bundles'
import { enqueueEval } from '../services/evals'
import type { BundleFiles } from '../services/bundles'
import type { PublishResponse } from '@hub/types'

export async function publishRoutes(fastify: FastifyInstance) {
  
  // Publish new agent bundle
  fastify.post('/v1/publish', {
    preHandler: async (request, reply) => {
      // Extract auth token
      const authHeader = request.headers.authorization
      if (!authHeader?.startsWith('Bearer ')) {
        return reply.code(401).send({ ok: false, error: 'Missing or invalid authorization header' })
      }

      const token = authHeader.slice(7)
      const auth = await verifyApiKey(token)

      if (!auth.valid || !auth.permissions?.includes('publish')) {
        return reply.code(401).send({ ok: false, error: 'Invalid API key or insufficient permissions' })
      }

      // Add to request context
      ;(request as any).auth = {
        maintainer: auth.maintainer,
        permissions: auth.permissions,
      }
    },
  }, async (request, reply) => {
    try {
      const parts = request.parts()
      const files: Partial<BundleFiles> = {}
      
      // Process multipart form data
      for await (const part of parts) {
        if (part.type === 'file' && part.fieldname) {
          const buffer = await part.toBuffer()
          
          // Map field names to expected file names
          const fileMap: Record<string, keyof BundleFiles> = {
            'manifest': 'manifest.yml',
            'manifestSig': 'manifest.sig',
            'persona': 'persona.json',
            'policy': 'policy.json',
            'tools': 'tools.json',
            'pack': 'pack.sqlite',
            'eval': 'eval.zip',
          }
          
          const fileName = fileMap[part.fieldname]
          if (fileName) {
            files[fileName] = buffer
          }
        }
      }

      // Validate required files
      const required: (keyof BundleFiles)[] = [
        'manifest.yml',
        'manifest.sig', 
        'persona.json',
        'policy.json',
        'tools.json'
      ]
      
      const missing = required.filter(name => !files[name])
      if (missing.length > 0) {
        const response: PublishResponse = {
          ok: false,
          reason: `Missing required files: ${missing.join(', ')}`,
        }
        return reply.code(400).send(response)
      }

      // Ingest bundle
      const maintainerId = (request as any).auth.maintainer.id
      const result = await ingestBundle(files as BundleFiles, maintainerId)
      
      if (!result.success) {
        const response: PublishResponse = {
          ok: false,
          reason: result.errors.join('; '),
        }
        return reply.code(400).send(response)
      }

      // Enqueue evaluation
      if (result.versionId) {
        await enqueueEval(result.versionId)
      }

      const response: PublishResponse = {
        ok: true,
        versionId: result.versionId,
      }
      
      return response

    } catch (error) {
      console.error('Publish failed:', error)
      
      const response: PublishResponse = {
        ok: false,
        reason: error instanceof Error ? error.message : 'Internal server error',
      }
      
      return reply.code(500).send(response)
    }
  })

  // Get publish status (for polling after upload)
  fastify.get('/v1/publish/:versionId/status', {
    preHandler: async (request, reply) => {
      const authHeader = request.headers.authorization
      if (!authHeader?.startsWith('Bearer ')) {
        return reply.code(401).send({ ok: false, error: 'Missing or invalid authorization header' })
      }

      const token = authHeader.slice(7)
      const auth = await verifyApiKey(token)

      if (!auth.valid) {
        return reply.code(401).send({ ok: false, error: 'Invalid API key' })
      }

      ;(request as any).auth = {
        maintainer: auth.maintainer,
        permissions: auth.permissions,
      }
    },
  }, async (request, reply) => {
    const { versionId } = request.params as { versionId: string }
    
    const version = await prisma.agentVersion.findUnique({
      where: { id: versionId },
      include: {
        agent: {
          include: {
            maintainers: true,
          },
        },
      },
    })

    if (!version) {
      return reply.code(404).send({ ok: false, error: 'Version not found' })
    }

    // Check if user has access to this agent
    const maintainerId = (request as any).auth.maintainer.id
    const hasAccess = version.agent.maintainers.some(m => m.maintainerId === maintainerId)
    
    if (!hasAccess) {
      return reply.code(403).send({ ok: false, error: 'Access denied' })
    }

    return {
      ok: true,
      versionId,
      status: {
        evalStatus: version.evalStatus,
        qualityScore: version.qualityScore,
        latencyP50: version.latencyP50,
        tokenEff: version.tokenEff,
        createdAt: version.createdAt.toISOString(),
      },
    }
  })
}