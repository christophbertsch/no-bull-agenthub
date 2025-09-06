import { test as setup, expect } from '@playwright/test'
import { HubApiClient } from './fixtures/api-client'

const authFile = 'playwright/.auth/user.json'

setup('authenticate', async ({ page, request }) => {
  console.log('🔑 Setting up authentication...')

  // CRITICAL: Verify we're using real environment variables, not hardcoded values
  if (!process.env.TEST_USER_EMAIL || process.env.TEST_USER_EMAIL.includes('example') || process.env.TEST_USER_EMAIL.includes('test@')) {
    throw new Error('❌ TEST_USER_EMAIL must be a real email, not a placeholder')
  }

  if (!process.env.GITHUB_CLIENT_ID || process.env.GITHUB_CLIENT_ID === 'your-github-client-id') {
    throw new Error('❌ GITHUB_CLIENT_ID must be configured with real value')
  }

  // Create API client for backend operations
  const apiClient = new HubApiClient(process.env.API_BASE_URL || 'http://localhost:8787', request)

  // Step 1: Create test maintainer account via API
  console.log('👤 Creating test maintainer account...')
  
  const maintainer = await apiClient.createTestMaintainer({
    handle: process.env.TEST_USER_GITHUB_HANDLE!,
    email: process.env.TEST_USER_EMAIL!,
    name: 'E2E Test User',
    pubKey: process.env.TEST_USER_PUBLIC_KEY!
  })

  // Step 2: Create API key for the maintainer
  console.log('🗝️  Creating API key...')
  const apiKey = await apiClient.createApiKey(maintainer.id, {
    name: 'E2E Test Key',
    permissions: ['publish', 'read']
  })

  // Step 3: Perform GitHub OAuth flow
  console.log('🔐 Performing GitHub OAuth...')
  
  // Navigate to the app
  await page.goto('/')

  // Click login button
  await page.click('[data-testid="login-button"]')

  // Handle GitHub OAuth (this requires TEST_USER_GITHUB_TOKEN)
  await page.waitForURL('**/github.com/login/oauth/**')
  
  // Fill GitHub credentials
  await page.fill('#login_field', process.env.TEST_USER_GITHUB_USERNAME!)
  await page.fill('#password', process.env.TEST_USER_GITHUB_PASSWORD!)
  await page.click('[type="submit"]')

  // Handle authorization if needed
  const authorizeButton = page.locator('button[data-octo-click="oauth_application_authorization"]')
  if (await authorizeButton.isVisible()) {
    await authorizeButton.click()
  }

  // Wait for redirect back to app
  await page.waitForURL('http://localhost:3000/**')
  
  // Verify we're logged in
  await expect(page.locator('[data-testid="user-menu"]')).toBeVisible()
  
  // Navigate to account page and add the API key to localStorage for tests
  await page.goto('/account')
  
  // Store API key in localStorage for tests to use
  await page.addInitScript((apiKeyValue) => {
    localStorage.setItem('e2e-api-key', apiKeyValue)
  }, apiKey.key)

  // Verify account page loads
  await expect(page.locator('h1', { hasText: 'Account Settings' })).toBeVisible()

  // Save signed-in state
  await page.context().storageState({ path: authFile })

  console.log('✅ Authentication setup completed')
})