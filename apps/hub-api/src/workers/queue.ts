import { Queue, Worker } from 'bullmq'
import Redis from 'ioredis'
import { env } from '../env'
import { processEvalJob } from '../services/evals'

// Redis connection
const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: 3,
})

// Create queue for evaluation jobs
export const evalQueue = new Queue('eval', { 
  connection: redis,
  defaultJobOptions: {
    removeOnComplete: 100,
    removeOnFail: 50,
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 5000,
    },
  },
})

// Worker to process evaluation jobs
const evalWorker = new Worker('eval', async (job) => {
  const { jobId } = job.data
  await processEvalJob(jobId)
}, { 
  connection: redis,
  concurrency: 2, // Process up to 2 eval jobs concurrently
})

evalWorker.on('completed', (job) => {
  console.log(`✅ Eval job ${job.id} completed`)
})

evalWorker.on('failed', (job, err) => {
  console.error(`❌ Eval job ${job?.id} failed:`, err)
})

evalWorker.on('error', (err) => {
  console.error('🔥 Eval worker error:', err)
})

// Enqueue evaluation job
export async function enqueueEvalJob(jobId: string): Promise<void> {
  await evalQueue.add('processEval', { jobId }, {
    priority: 10,
    delay: 1000, // 1 second delay to allow database transaction to complete
  })
}

// Graceful shutdown
export async function closeQueue(): Promise<void> {
  await evalWorker.close()
  await evalQueue.close()
  redis.disconnect()
}