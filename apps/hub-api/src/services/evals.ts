import { prisma } from '../db/prisma'
import { env } from '../env'
import { spawn } from 'node:child_process'
import { writeFile, mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import type { EvalReport } from '@hub/types'

export interface EvalJobStatus {
  id: string
  versionId: string
  status: 'pending' | 'running' | 'completed' | 'failed'
  startedAt?: Date
  completedAt?: Date
  error?: string
  report?: EvalReport
}

/**
 * Enqueue an evaluation job
 */
export async function enqueueEval(versionId: string): Promise<string> {
  const job = await prisma.evalJob.create({
    data: {
      versionId,
      status: 'pending',
    },
  })

  // TODO: Add to actual job queue (BullMQ, etc.)
  // For now, process immediately in background
  processEvalJob(job.id).catch(console.error)

  return job.id
}

/**
 * Process an evaluation job
 */
export async function processEvalJob(jobId: string): Promise<void> {
  const job = await prisma.evalJob.findUnique({
    where: { id: jobId },
  })

  if (!job || job.status !== 'pending') {
    return
  }

  try {
    // Mark as running
    await prisma.evalJob.update({
      where: { id: jobId },
      data: {
        status: 'running',
        startedAt: new Date(),
      },
    })

    // Get the agent version
    const version = await prisma.agentVersion.findUnique({
      where: { id: job.versionId },
    })

    if (!version) {
      throw new Error(`Agent version not found: ${job.versionId}`)
    }

    // Create temporary bundle
    const tempDir = await mkdtemp(join(tmpdir(), 'eval-'))
    const bundlePath = join(tempDir, 'bundle.zip')

    try {
      // Create bundle zip (simplified - in real implementation, use the bundle service)
      await writeFile(join(tempDir, 'manifest.yml'), version.manifestYaml)
      await writeFile(join(tempDir, 'manifest.sig'), Buffer.from(version.manifestSig, 'hex'))
      await writeFile(join(tempDir, 'persona.json'), version.personaJson)
      await writeFile(join(tempDir, 'policy.json'), version.policyJson)
      await writeFile(join(tempDir, 'tools.json'), version.toolsJson)

      // Run evaluation
      const report = await runNoBullEval(bundlePath)

      // Update job with results
      await prisma.$transaction(async (tx) => {
        await tx.evalJob.update({
          where: { id: jobId },
          data: {
            status: 'completed',
            completedAt: new Date(),
            reportJson: JSON.stringify(report),
          },
        })

        await tx.agentVersion.update({
          where: { id: job.versionId },
          data: {
            evalStatus: report.pass ? 'pass' : 'fail',
            evalReport: JSON.stringify(report),
            qualityScore: report.qualityScore,
            latencyP50: report.latencyP50,
            tokenEff: report.tokenEfficiency,
          },
        })
      })

    } finally {
      // Clean up temp directory
      await rm(tempDir, { recursive: true, force: true })
    }

  } catch (error) {
    console.error(`Eval job ${jobId} failed:`, error)
    
    await prisma.evalJob.update({
      where: { id: jobId },
      data: {
        status: 'failed',
        completedAt: new Date(),
        error: error instanceof Error ? error.message : String(error),
      },
    })
  }
}

/**
 * Run nobull-eval against a bundle
 */
async function runNoBullEval(bundlePath: string): Promise<EvalReport> {
  return new Promise((resolve, reject) => {
    const child = spawn(env.NOBULL_EVAL_BIN, [
      'run',
      '--bundle', bundlePath,
      '--models', 'local-llm:gptq,gpt-4o-mini',
      '--policy', 'evidence-first',
      '--format', 'json'
    ])

    let stdout = ''
    let stderr = ''

    child.stdout.on('data', (data) => {
      stdout += data.toString()
    })

    child.stderr.on('data', (data) => {
      stderr += data.toString()
    })

    child.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`nobull-eval failed with code ${code}: ${stderr}`))
        return
      }

      try {
        const report = JSON.parse(stdout) as EvalReport
        resolve(report)
      } catch (error) {
        reject(new Error(`Failed to parse eval report: ${error}`))
      }
    })

    child.on('error', (error) => {
      reject(new Error(`Failed to spawn nobull-eval: ${error}`))
    })
  })
}

/**
 * Get evaluation job status
 */
export async function getEvalJobStatus(jobId: string): Promise<EvalJobStatus | null> {
  const job = await prisma.evalJob.findUnique({
    where: { id: jobId },
  })

  if (!job) {
    return null
  }

  return {
    id: job.id,
    versionId: job.versionId,
    status: job.status as any,
    startedAt: job.startedAt || undefined,
    completedAt: job.completedAt || undefined,
    error: job.error || undefined,
    report: job.reportJson ? JSON.parse(job.reportJson) : undefined,
  }
}

/**
 * Get evaluation report for an agent version
 */
export async function getEvalReport(agentId: string, version: string): Promise<EvalReport | null> {
  const agentVersion = await prisma.agentVersion.findUnique({
    where: { id: `${agentId}@${version}` },
  })

  if (!agentVersion?.evalReport) {
    return null
  }

  try {
    return JSON.parse(agentVersion.evalReport)
  } catch (error) {
    console.error('Failed to parse eval report:', error)
    return null
  }
}