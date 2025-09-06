import { z } from 'zod'

// Manifest Types
export const ManifestSchema = z.object({
  id: z.string().regex(/^[a-z0-9.-]+$/),
  version: z.string().regex(/^\d+\.\d+\.\d+(-[\w.-]+)?$/),
  name: z.string(),
  summary: z.string(),
  license: z.string(),
  compat: z.object({
    nobull: z.string(),
    models: z.array(z.string()),
    os: z.array(z.string()),
  }),
  hashes: z.record(z.string().startsWith('sha256-')),
  channel: z.enum(['stable', 'candidate', 'nightly']).default('stable'),
  maintainer: z.object({
    org: z.string(),
    contact: z.string().email(),
  }),
})

export type Manifest = z.infer<typeof ManifestSchema>

// Agent Types
export interface AgentSummary {
  id: string
  name: string
  summary: string
  tags: string[]
  latestVersion: string
  channel: string
  qualityScore?: number
  badges?: string[]
}

export interface AgentDetail extends AgentSummary {
  versions: AgentVersionInfo[]
  maintainers: MaintainerInfo[]
  createdAt: string
  updatedAt: string
}

export interface AgentVersionInfo {
  version: string
  channel: string
  evalStatus: 'pending' | 'pass' | 'fail'
  qualityScore?: number
  latencyP50?: number
  tokenEff?: number
  createdAt: string
}

export interface MaintainerInfo {
  handle: string
  name?: string
  avatarUrl?: string
  role: string
}

// Bundle Types
export const PersonaSchema = z.object({
  name: z.string(),
  role: z.string(),
  personality: z.string(),
  expertise: z.array(z.string()),
  communication_style: z.string(),
})

export const PolicySchema = z.object({
  behavior: z.string(),
  safety_level: z.enum(['strict', 'moderate', 'permissive']),
  max_tokens: z.number().positive(),
  timeout_ms: z.number().positive(),
})

export const ToolSchema = z.object({
  name: z.string(),
  enabled: z.boolean(),
  config: z.record(z.any()).optional(),
})

export const ToolsSchema = z.object({
  tools: z.array(ToolSchema),
})

export type Persona = z.infer<typeof PersonaSchema>
export type Policy = z.infer<typeof PolicySchema>
export type Tool = z.infer<typeof ToolSchema>
export type Tools = z.infer<typeof ToolsSchema>

// API Request/Response Types
export interface PublishRequest {
  manifest: File
  manifestSig: File
  persona: File
  policy: File
  tools: File
  pack?: File
}

export interface PublishResponse {
  ok: boolean
  versionId?: string
  reason?: string
}

export interface AgentListQuery {
  q?: string
  tag?: string
  channel?: string
  limit?: number
  offset?: number
}

export interface AgentListResponse {
  agents: AgentSummary[]
  total: number
  limit: number
  offset: number
}

// Contribution Types
export const ContributionMetricSchema = z.object({
  agentId: z.string(),
  version: z.string().optional(),
  userAnonId: z.string(),
  layer: z.enum(['agent', 'project', 'user']),
  evidence: z.number().min(0).max(1),
  latencyMs: z.number().positive(),
  tokenEff: z.number().min(0).max(1),
  grounded: z.boolean(),
})

export type ContributionMetric = z.infer<typeof ContributionMetricSchema>

// Evaluation Types
export interface EvalReport {
  pass: boolean
  qualityScore: number
  latencyP50: number
  tokenEfficiency: number
  details: {
    tasks: EvalTaskResult[]
    summary: string
  }
}

export interface EvalTaskResult {
  name: string
  pass: boolean
  score: number
  evidence: number
  latency: number
  details?: any
}

// Authentication Types
export interface AuthUser {
  id: string
  handle: string
  email: string
  name?: string
  avatarUrl?: string
  role: 'maintainer' | 'admin'
}

export interface ApiKeyInfo {
  id: string
  name: string
  prefix: string
  permissions: string[]
  lastUsedAt?: string
  expiresAt?: string
  createdAt: string
}

// Storage Types
export interface StorageConfig {
  endpoint: string
  bucket: string
  accessKey: string
  secretKey: string
}

// Error Types
export interface ApiError {
  ok: false
  error: string
  code?: string
  details?: any
}

export interface ApiSuccess<T = any> {
  ok: true
  data: T
}

export type ApiResponse<T = any> = ApiSuccess<T> | ApiError

// Utility Types
export type Channel = 'stable' | 'candidate' | 'nightly'
export type EvalStatus = 'pending' | 'pass' | 'fail'
export type ContributionStatus = 'quarantine' | 'approved' | 'rejected'