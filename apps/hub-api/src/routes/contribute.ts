import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../db/prisma'
import { ContributionMetricSchema } from '@hub/types'

const ContributeMetricSchema = ContributionMetricSchema

const ContributePackSchema = z.object({
  agentId: z.string(),
  userAnonId: z.string(),
})

export async function contributeRoutes(fastify: FastifyInstance) {
  
  // Submit usage metrics
  fastify.post('/v1/contribute/metrics', {
    schema: {
      body: ContributeMetricSchema,
    },
  }, async (request, reply) => {
    try {
      const metric = request.body as z.infer<typeof ContributeMetricSchema>
      
      // Validate that the agent exists
      const agent = await prisma.agent.findUnique({
        where: { id: metric.agentId },
      })
      
      if (!agent) {
        return reply.code(404).send({ ok: false, error: 'Agent not found' })
      }
      
      // If version is specified, validate it exists
      if (metric.version) {
        const version = await prisma.agentVersion.findUnique({
          where: { id: `${metric.agentId}@${metric.version}` },
        })
        
        if (!version) {
          return reply.code(404).send({ ok: false, error: 'Agent version not found' })
        }
      }

      // Store the metric
      await prisma.contributionMetric.create({
        data: {
          agentId: metric.agentId,
          version: metric.version,
          userAnonId: metric.userAnonId,
          layer: metric.layer,
          evidence: metric.evidence,
          latencyMs: metric.latencyMs,
          tokenEff: metric.tokenEff,
          grounded: metric.grounded,
        },
      })

      return { ok: true }

    } catch (error) {
      console.error('Metrics contribution failed:', error)
      return reply.code(500).send({ 
        ok: false, 
        error: error instanceof Error ? error.message : 'Internal server error' 
      })
    }
  })

  // Submit knowledge pack contribution
  fastify.post('/v1/contribute/pack', {
    schema: {
      body: ContributePackSchema,
    },
  }, async (request, reply) => {
    try {
      const parts = request.parts()
      let packData: Buffer | null = null
      let metadata: any = {}

      // Process multipart form data
      for await (const part of parts) {
        if (part.type === 'file' && part.fieldname === 'pack') {
          packData = await part.toBuffer()
        } else if (part.type === 'field') {
          try {
            metadata[part.fieldname] = JSON.parse(part.value as string)
          } catch {
            metadata[part.fieldname] = part.value
          }
        }
      }

      if (!packData) {
        return reply.code(400).send({ ok: false, error: 'Missing pack file' })
      }

      const { agentId, userAnonId } = metadata
      
      if (!agentId || !userAnonId) {
        return reply.code(400).send({ ok: false, error: 'Missing required fields: agentId, userAnonId' })
      }

      // Validate that the agent exists
      const agent = await prisma.agent.findUnique({
        where: { id: agentId },
      })
      
      if (!agent) {
        return reply.code(404).send({ ok: false, error: 'Agent not found' })
      }

      // Store pack data (stub - would upload to object storage)
      const blobUrl = `storage://contributions/${agentId}/${userAnonId}/${Date.now()}.sqlite`

      // Create contribution record
      const contribution = await prisma.contributionPack.create({
        data: {
          agentId,
          userAnonId,
          sizeBytes: packData.length,
          status: 'quarantine',
          blobUrl,
        },
      })

      return { 
        ok: true, 
        contributionId: contribution.id,
        status: 'quarantine',
        message: 'Contribution received and queued for review'
      }

    } catch (error) {
      console.error('Pack contribution failed:', error)
      return reply.code(500).send({ 
        ok: false, 
        error: error instanceof Error ? error.message : 'Internal server error' 
      })
    }
  })

  // Get leaderboard/aggregated metrics
  fastify.get('/v1/leaderboard', {
    schema: {
      querystring: z.object({
        agentId: z.string().optional(),
        layer: z.enum(['agent', 'project', 'user']).optional(),
        limit: z.coerce.number().min(1).max(100).default(10),
      }),
    },
  }, async (request, reply) => {
    const { agentId, layer, limit } = request.query as any
    
    try {
      const where = {
        ...(agentId && { agentId }),
        ...(layer && { layer }),
        // Only include metrics from the last 30 days
        ts: {
          gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        },
      }

      // Aggregate metrics by agent
      const metrics = await prisma.contributionMetric.groupBy({
        by: ['agentId'],
        where,
        _avg: {
          evidence: true,
          latencyMs: true,
          tokenEff: true,
        },
        _count: {
          id: true,
        },
        orderBy: {
          _avg: {
            evidence: 'desc',
          },
        },
        take: limit,
      })

      // Enrich with agent info
      const leaderboard = await Promise.all(
        metrics.map(async (metric) => {
          const agent = await prisma.agent.findUnique({
            where: { id: metric.agentId },
            select: {
              id: true,
              displayName: true,
              summary: true,
            },
          })

          return {
            agent: agent || { id: metric.agentId, displayName: 'Unknown', summary: '' },
            metrics: {
              avgEvidence: metric._avg.evidence || 0,
              avgLatency: metric._avg.latencyMs || 0,
              avgTokenEff: metric._avg.tokenEff || 0,
              totalSamples: metric._count.id,
            },
          }
        })
      )

      return { ok: true, leaderboard }

    } catch (error) {
      console.error('Leaderboard query failed:', error)
      return reply.code(500).send({ 
        ok: false, 
        error: error instanceof Error ? error.message : 'Internal server error' 
      })
    }
  })
}