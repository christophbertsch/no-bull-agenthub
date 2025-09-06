import { FullConfig } from '@playwright/test'
import { execSync } from 'child_process'

async function globalSetup(config: FullConfig) {
  console.log('🚀 Starting global test setup...')

  // Verify required environment variables
  const requiredEnvVars = [
    'DATABASE_URL',
    'GITHUB_CLIENT_ID',
    'GITHUB_CLIENT_SECRET',
    'JWT_SECRET',
    'TEST_USER_EMAIL',
    'TEST_USER_GITHUB_TOKEN'
  ]

  const missing = requiredEnvVars.filter(env => !process.env[env])
  if (missing.length > 0) {
    throw new Error(`❌ Missing required environment variables: ${missing.join(', ')}`)
  }

  // Validate no hardcoded values in critical files
  try {
    console.log('🔍 Checking for hardcoded credentials and mock data...')
    execSync('node tests/utils/check-hardcoded-values.js', { stdio: 'inherit' })
  } catch (error) {
    throw new Error('❌ Hardcoded credentials or mock data found. Fix before running tests.')
  }

  try {
    // Start services
    console.log('🐳 Starting test services...')
    execSync('docker-compose -f docker-compose.test.yml up -d --wait', { stdio: 'inherit' })

    // Wait for database to be ready
    console.log('📊 Initializing test database...')
    execSync('pnpm --filter hub-api db:push', { stdio: 'inherit' })
    
    // Run production-safe seed (no hardcoded data)
    execSync('pnpm --filter hub-api db:seed:test', { stdio: 'inherit' })

    console.log('✅ Global setup completed successfully')
  } catch (error) {
    console.error('❌ Global setup failed:', error)
    throw error
  }
}

export default globalSetup