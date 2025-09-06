import Fastify from 'fastify'
import fastifyMultipart from '@fastify/multipart'
import fastifyCors from '@fastify/cors'
import { env } from './env'
import { catalogRoutes } from './routes/catalog'
import { publishRoutes } from './routes/publish'
import { contributeRoutes } from './routes/contribute'

// Create Fastify instance
const fastify = Fastify({ 
  logger: {
    level: env.NODE_ENV === 'production' ? 'info' : 'debug',
  }
})

async function start() {
  try {
    // Register plugins
    await fastify.register(fastifyCors, {
      origin: env.NODE_ENV === 'production' 
        ? ['https://hub.nobull.ai'] // Configure your production domains
        : true,
      credentials: true,
    })

    await fastify.register(fastifyMultipart, {
      limits: {
        fileSize: 100 * 1024 * 1024, // 100MB max file size
        files: 10, // Max 10 files per request
      },
    })

    // Register routes
    await fastify.register(catalogRoutes)
    await fastify.register(publishRoutes)
    await fastify.register(contributeRoutes)

    // Root route
    fastify.get('/', async () => {
      return {
        name: 'Agent Hub API',
        version: '0.1.0',
        description: 'LinkedIn for AI agents: discover, install, update, evaluate, and contribute',
        endpoints: {
          catalog: '/v1/agents',
          publish: '/v1/publish',
          contribute: '/v1/contribute',
          health: '/health',
        },
        docs: 'https://github.com/nobull/agent-hub',
      }
    })

    // Global error handler
    fastify.setErrorHandler((error, request, reply) => {
      fastify.log.error(error)
      
      if (error.validation) {
        return reply.status(400).send({
          ok: false,
          error: 'Validation error',
          details: error.validation,
        })
      }

      return reply.status(500).send({
        ok: false,
        error: env.NODE_ENV === 'production' 
          ? 'Internal server error' 
          : error.message,
      })
    })

    // Start server
    const address = await fastify.listen({
      port: env.PORT,
      host: '0.0.0.0',
    })

    fastify.log.info(`🚀 Agent Hub API server listening on ${address}`)
    
  } catch (error) {
    fastify.log.error(error)
    process.exit(1)
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  fastify.log.info('Received SIGTERM, shutting down gracefully')
  await fastify.close()
})

process.on('SIGINT', async () => {
  fastify.log.info('Received SIGINT, shutting down gracefully')
  await fastify.close()
})

// Start the server
start()