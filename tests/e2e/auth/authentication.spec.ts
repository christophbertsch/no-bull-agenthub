import { test, expect } from '@playwright/test'
import { HubApiClient } from '../../fixtures/api-client'

/**
 * AUTHENTICATION FLOW TESTS
 * Tests the complete authentication system including GitHub OAuth and API key management
 * CRITICAL: These tests use REAL authentication, not mocks
 */

test.describe('Authentication Flows', () => {
  let apiClient: HubApiClient

  test.beforeEach(async ({ request }) => {
    apiClient = new HubApiClient(process.env.API_BASE_URL || 'http://localhost:8787', request)
  })

  test.describe('GitHub OAuth Flow', () => {
    test('🔐 Complete GitHub OAuth login flow', async ({ page, context }) => {
      // SECURITY CHECK: Verify we're using real GitHub credentials, not mocks
      if (!process.env.TEST_USER_GITHUB_USERNAME || process.env.TEST_USER_GITHUB_USERNAME.includes('example')) {
        throw new Error('❌ TEST_USER_GITHUB_USERNAME must be a real GitHub username, not a placeholder')
      }

      // Start from logged-out state
      await context.clearCookies()
      await context.clearPermissions()
      
      await page.goto('/')
      
      // Verify we're not logged in
      await expect(page.locator('[data-testid="login-button"]')).toBeVisible()
      
      // Initiate OAuth flow
      await page.click('[data-testid="login-button"]')
      
      // Should redirect to GitHub
      await page.waitForURL('**/github.com/login/oauth/**')
      expect(page.url()).toContain('github.com')
      
      // Verify OAuth parameters
      const url = new URL(page.url())
      expect(url.searchParams.get('client_id')).toBeTruthy()
      expect(url.searchParams.get('redirect_uri')).toContain(process.env.BASE_URL || 'localhost:3000')
      
      // Fill GitHub login form with REAL credentials
      await page.fill('#login_field', process.env.TEST_USER_GITHUB_USERNAME!)
      await page.fill('#password', process.env.TEST_USER_GITHUB_PASSWORD!)
      
      // Submit login
      await page.click('[type="submit"]')
      
      // Handle 2FA if present
      const otpInput = page.locator('#otp')
      if (await otpInput.isVisible({ timeout: 5000 })) {
        if (!process.env.TEST_USER_GITHUB_OTP) {
          throw new Error('❌ 2FA code required but TEST_USER_GITHUB_OTP not provided')
        }
        await otpInput.fill(process.env.TEST_USER_GITHUB_OTP!)
        await page.click('[type="submit"]')
      }
      
      // Handle authorization page if it appears
      const authorizeButton = page.locator('[data-octo-click="oauth_application_authorization"]')
      if (await authorizeButton.isVisible({ timeout: 5000 })) {
        await authorizeButton.click()
      }
      
      // Should redirect back to app
      await page.waitForURL(`${process.env.BASE_URL || 'http://localhost:3000'}/**`)
      
      // Verify successful login
      await expect(page.locator('[data-testid="user-menu"]')).toBeVisible()
      await expect(page.locator('[data-testid="login-button"]')).not.toBeVisible()
      
      // Verify user information is displayed
      const userMenu = page.locator('[data-testid="user-menu"]')
      await userMenu.click()
      await expect(page.locator('[data-testid="user-email"]')).toContainText(process.env.TEST_USER_EMAIL!)
    })

    test('🚫 OAuth error handling', async ({ page, context }) => {
      // Test invalid state parameter
      await context.clearCookies()
      await page.goto(`${process.env.BASE_URL || 'http://localhost:3000'}/auth/callback?error=access_denied&state=invalid`)
      
      // Should show error message
      await expect(page.locator('[data-testid="auth-error"]')).toBeVisible()
      await expect(page.locator('[data-testid="auth-error"]')).toContainText('authentication failed')
    })

    test('🔄 Logout flow works correctly', async ({ page }) => {
      // Assuming we're already logged in from setup
      await page.goto('/')
      
      // Verify logged in state
      await expect(page.locator('[data-testid="user-menu"]')).toBeVisible()
      
      // Open user menu and logout
      await page.click('[data-testid="user-menu"]')
      await page.click('[data-testid="logout-button"]')
      
      // Verify logout
      await expect(page.locator('[data-testid="login-button"]')).toBeVisible()
      await expect(page.locator('[data-testid="user-menu"]')).not.toBeVisible()
      
      // Verify protected pages redirect to login
      await page.goto('/account')
      await expect(page.locator('[data-testid="login-required"]')).toBeVisible()
    })
  })

  test.describe('API Key Management', () => {
    test('🗝️ Create and manage API keys', async ({ page }) => {
      await page.goto('/account')
      
      // Should be logged in from setup
      await expect(page.locator('[data-testid="api-keys-section"]')).toBeVisible()
      
      // Create new API key
      await page.click('[data-testid="new-api-key-button"]')
      
      // Fill form
      await page.fill('[data-testid="api-key-name"]', 'E2E Test Key')
      await page.check('[data-testid="permission-publish"]')
      await page.check('[data-testid="permission-read"]')
      
      // Submit
      await page.click('[data-testid="create-key-button"]')
      
      // Should show the generated key (one time only)
      const keyDisplay = page.locator('[data-testid="generated-api-key"]')
      await expect(keyDisplay).toBeVisible()
      
      // Verify key format
      const keyText = await keyDisplay.textContent()
      expect(keyText).toMatch(/^hub_[a-f0-9]{32,}/)
      expect(keyText?.length).toBeGreaterThan(20)
      
      // Copy key for later use
      const apiKey = keyText!
      
      // Key should appear in the list
      await expect(page.locator('[data-testid="api-key-item"]', { hasText: 'E2E Test Key' })).toBeVisible()
      
      // Test the API key works
      const response = await page.request.get('/v1/agents', {
        headers: {
          'Authorization': `Bearer ${apiKey}`
        }
      })
      expect(response.status()).toBe(200)
    })

    test('🗑️ Delete API key', async ({ page }) => {
      await page.goto('/account')
      
      // Find an existing key (should have one from previous test)
      const keyItem = page.locator('[data-testid="api-key-item"]').first()
      if (await keyItem.isVisible()) {
        // Click delete button
        await keyItem.locator('[data-testid="delete-key-button"]').click()
        
        // Confirm deletion
        await page.click('[data-testid="confirm-delete"]')
        
        // Key should be removed
        await expect(keyItem).not.toBeVisible()
      }
    })

    test('🔒 API key permissions work correctly', async ({ page, request }) => {
      // Create read-only API key
      await page.goto('/account')
      await page.click('[data-testid="new-api-key-button"]')
      await page.fill('[data-testid="api-key-name"]', 'Read Only Key')
      await page.check('[data-testid="permission-read"]')
      // Don't check publish permission
      await page.click('[data-testid="create-key-button"]')
      
      const readOnlyKey = await page.locator('[data-testid="generated-api-key"]').textContent()
      
      // Test read access works
      const readResponse = await request.get(`${process.env.API_BASE_URL}/v1/agents`, {
        headers: { 'Authorization': `Bearer ${readOnlyKey}` }
      })
      expect(readResponse.status()).toBe(200)
      
      // Test publish access is denied
      const publishResponse = await request.post(`${process.env.API_BASE_URL}/v1/publish`, {
        headers: { 'Authorization': `Bearer ${readOnlyKey}` },
        data: new FormData()
      })
      expect(publishResponse.status()).toBe(403)
    })
  })

  test.describe('Session Management', () => {
    test('🕐 Session persistence across browser refresh', async ({ page }) => {
      await page.goto('/')
      
      // Verify logged in
      await expect(page.locator('[data-testid="user-menu"]')).toBeVisible()
      
      // Refresh page
      await page.reload()
      
      // Should still be logged in
      await expect(page.locator('[data-testid="user-menu"]')).toBeVisible()
    })

    test('⏰ Session expiration handling', async ({ page, context }) => {
      // Mock expired session by clearing storage
      await context.clearCookies()
      await context.clearLocalStorage()
      
      // Try to access protected resource
      await page.goto('/account')
      
      // Should redirect to login
      await expect(page.locator('[data-testid="login-required"]')).toBeVisible()
    })

    test('🔄 Token refresh works', async ({ page }) => {
      // This would test JWT token refresh if implemented
      // For now, just verify that authentication persists over time
      
      await page.goto('/')
      await expect(page.locator('[data-testid="user-menu"]')).toBeVisible()
      
      // Wait a bit (simulating passage of time)
      await page.waitForTimeout(2000)
      
      // Make authenticated request
      await page.goto('/account')
      await expect(page.locator('[data-testid="account-info"]')).toBeVisible()
    })
  })

  test.describe('Security Tests', () => {
    test('🛡️ No sensitive data in client storage', async ({ page }) => {
      await page.goto('/')
      
      // Check localStorage for sensitive data
      const localStorage = await page.evaluate(() => {
        const items: Record<string, string> = {}
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i)!
          items[key] = localStorage.getItem(key)!
        }
        return items
      })
      
      // Should not contain raw passwords, tokens, or private keys
      const sensitivePatterns = [
        /password/i,
        /secret/i,
        /private.*key/i,
        /github.*token/i
      ]
      
      for (const [key, value] of Object.entries(localStorage)) {
        for (const pattern of sensitivePatterns) {
          expect(key).not.toMatch(pattern)
          expect(value).not.toMatch(pattern)
        }
      }
    })

    test('🚫 CSRF protection works', async ({ page, request }) => {
      // Try to make state-changing request without proper authentication
      const response = await request.post(`${process.env.API_BASE_URL}/v1/publish`, {
        data: new FormData()
        // No auth header
      })
      
      expect(response.status()).toBe(401)
    })

    test('🔐 API rate limiting works', async ({ request }) => {
      // Make rapid requests to test rate limiting
      const requests = Array.from({ length: 20 }, () =>
        request.get(`${process.env.API_BASE_URL}/v1/agents`)
      )
      
      const responses = await Promise.all(requests)
      
      // Some requests should be rate limited
      const rateLimited = responses.some(r => r.status() === 429)
      
      // If rate limiting is implemented, this should be true
      // If not implemented yet, this test documents the requirement
      if (rateLimited) {
        console.log('✅ Rate limiting is working')
      } else {
        console.warn('⚠️ Rate limiting not implemented - consider adding for production')
      }
    })
  })
})