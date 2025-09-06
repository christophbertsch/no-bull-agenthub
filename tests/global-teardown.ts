import { FullConfig } from '@playwright/test'
import { execSync } from 'child_process'

async function globalTeardown(config: FullConfig) {
  console.log('🧹 Starting global test teardown...')

  try {
    // Clean up test services
    console.log('🐳 Stopping test services...')
    execSync('docker-compose -f docker-compose.test.yml down -v', { stdio: 'inherit' })

    // Clean up test artifacts
    console.log('🗑️  Cleaning up test artifacts...')
    execSync('rm -rf test-results playwright-report playwright/.auth/*.json', { stdio: 'inherit' })

    console.log('✅ Global teardown completed successfully')
  } catch (error) {
    console.error('⚠️  Global teardown encountered errors:', error)
    // Don't throw - teardown errors shouldn't fail the test run
  }
}

export default globalTeardown