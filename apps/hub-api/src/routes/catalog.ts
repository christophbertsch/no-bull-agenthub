import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../db/prisma'
import { getBundleStream } from '../services/bundles'
import { getEvalReport } from '../services/evals'
import type { AgentListQuery, AgentListResponse, AgentSummary, AgentDetail } from '@hub/types'

const AgentListQuerySchema = z.object({
  q: z.string().optional(),
  tag: z.string().optional(),
  channel: z.enum(['stable', 'candidate', 'nightly']).default('stable'),
  limit: z.coerce.number().min(1).max(100).default(20),
  offset: z.coerce.number().min(0).default(0),
})

export async function catalogRoutes(fastify: FastifyInstance) {
  
  // List agents
  fastify.get('/v1/agents', {
    schema: {
      querystring: AgentListQuerySchema,
    },
  }, async (request, reply) => {
    const query = request.query as z.infer<typeof AgentListQuerySchema>
    
    const where = {
      versions: {
        some: {
          channel: query.channel,
          evalStatus: query.channel === 'stable' ? 'pass' : { in: ['pass', 'pending'] },
        },
      },
      ...(query.tag && { tags: { has: query.tag } }),
      ...(query.q && {
        OR: [
          { displayName: { contains: query.q, mode: 'insensitive' as const } },
          { summary: { contains: query.q, mode: 'insensitive' as const } },
          { tags: { hasSome: [query.q] } },
        ],
      }),
    }

    const [agents, total] = await Promise.all([
      prisma.agent.findMany({
        where,
        include: {
          versions: {
            where: { channel: query.channel },
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
        orderBy: { updatedAt: 'desc' },
        skip: query.offset,
        take: query.limit,
      }),
      prisma.agent.count({ where }),
    ])

    const agentSummaries: AgentSummary[] = agents.map(agent => ({
      id: agent.id,
      name: agent.displayName,
      summary: agent.summary,
      tags: agent.tags,
      latestVersion: agent.versions[0]?.version || '0.0.0',
      channel: query.channel,
      qualityScore: agent.versions[0]?.qualityScore || undefined,
      badges: getBadges(agent.versions[0]),
    }))

    const response: AgentListResponse = {
      agents: agentSummaries,
      total,
      limit: query.limit,
      offset: query.offset,
    }

    return response
  })

  // Get agent details
  fastify.get('/v1/agents/:id', async (request, reply) => {
    const { id } = request.params as { id: string }
    
    const agent = await prisma.agent.findUnique({
      where: { id },
      include: {
        versions: {
          orderBy: { createdAt: 'desc' },
          select: {
            version: true,
            channel: true,
            evalStatus: true,
            qualityScore: true,
            latencyP50: true,
            tokenEff: true,
            createdAt: true,
          },
        },
        maintainers: {
          include: {
            maintainer: {
              select: {
                handle: true,
                name: true,
                avatarUrl: true,
              },
            },
          },
        },
      },
    })

    if (!agent) {
      return reply.code(404).send({ ok: false, error: 'Agent not found' })
    }

    const detail: AgentDetail = {
      id: agent.id,
      name: agent.displayName,
      summary: agent.summary,
      tags: agent.tags,
      latestVersion: agent.versions[0]?.version || '0.0.0',
      channel: agent.versions[0]?.channel || 'stable',
      qualityScore: agent.versions[0]?.qualityScore || undefined,
      versions: agent.versions.map(v => ({
        version: v.version,
        channel: v.channel,
        evalStatus: v.evalStatus as any,
        qualityScore: v.qualityScore || undefined,
        latencyP50: v.latencyP50 || undefined,
        tokenEff: v.tokenEff || undefined,
        createdAt: v.createdAt.toISOString(),
      })),
      maintainers: agent.maintainers.map(m => ({
        handle: m.maintainer.handle,
        name: m.maintainer.name || undefined,
        avatarUrl: m.maintainer.avatarUrl || undefined,
        role: m.role,
      })),
      createdAt: agent.createdAt.toISOString(),
      updatedAt: agent.updatedAt.toISOString(),
    }

    return detail
  })

  // Download bundle
  fastify.get('/v1/agents/:id/:version/bundle', {
    schema: {
      params: z.object({
        id: z.string(),
        version: z.string(),
      }),
    },
  }, async (request, reply) => {
    const { id, version } = request.params as { id: string; version: string }
    
    const bundleStream = await getBundleStream(id, version)
    
    if (!bundleStream) {
      return reply.code(404).send({ ok: false, error: 'Bundle not found' })
    }

    reply.header('content-type', 'application/zip')
    reply.header('content-disposition', `attachment; filename="${id}-${version}.zip"`)
    
    return reply.send(bundleStream)
  })

  // Get evaluation report
  fastify.get('/v1/agents/:id/:version/report', {
    schema: {
      params: z.object({
        id: z.string(),
        version: z.string(),
      }),
    },
  }, async (request, reply) => {
    const { id, version } = request.params as { id: string; version: string }
    
    const report = await getEvalReport(id, version)
    
    if (!report) {
      return reply.code(404).send({ ok: false, error: 'Evaluation report not found' })
    }

    return report
  })

  // Health check
  fastify.get('/health', async (request, reply) => {
    return { ok: true, timestamp: new Date().toISOString() }
  })
}

/**
 * Generate badges for an agent version
 */
function getBadges(version: any): string[] {
  if (!version) return []
  
  const badges: string[] = []
  
  if (version.evalStatus === 'pass') {
    badges.push('verified')
  }
  
  if (version.qualityScore && version.qualityScore > 0.9) {
    badges.push('high-quality')
  }
  
  if (version.latencyP50 && version.latencyP50 < 1000) {
    badges.push('fast')
  }
  
  if (version.tokenEff && version.tokenEff > 0.8) {
    badges.push('efficient')
  }
  
  return badges
}