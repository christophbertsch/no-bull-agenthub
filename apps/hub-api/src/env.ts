import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(8787),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32),
  
  // GitHub OAuth
  GITHUB_CLIENT_ID: z.string(),
  GITHUB_CLIENT_SECRET: z.string(),
  
  // Storage
  STORAGE_ENDPOINT: z.string().url(),
  STORAGE_BUCKET: z.string(),
  STORAGE_ACCESS_KEY: z.string(),
  STORAGE_SECRET_KEY: z.string(),
  
  // Crypto
  TRUSTED_ROOT_KEYS: z.string().transform((val) => 
    val.split(',').map(key => {
      const [type, hex] = key.split(':')
      return { type, hex }
    })
  ),
  
  // Worker
  REDIS_URL: z.string().url().optional().default('redis://localhost:6379'),
  
  // Eval
  NOBULL_EVAL_BIN: z.string().default('nobull-eval'),
})

export type Env = z.infer<typeof envSchema>

let env: Env

try {
  env = envSchema.parse(process.env)
} catch (error) {
  console.error('❌ Invalid environment variables:')
  if (error instanceof z.ZodError) {
    error.errors.forEach((err) => {
      console.error(`  ${err.path.join('.')}: ${err.message}`)
    })
  }
  process.exit(1)
}

export { env }