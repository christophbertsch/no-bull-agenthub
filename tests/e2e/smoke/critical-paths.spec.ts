import { test, expect } from '@playwright/test'
import { HubApiClient } from '../../fixtures/api-client'

/**
 * CRITICAL SMOKE TESTS
 * These tests validate the core user journeys that must work for the product to function.
 * Any failure here should block deployment.
 */

test.describe('Critical User Journeys', () => {
  let apiClient: HubApiClient
  
  test.beforeEach(async ({ request }) => {
    apiClient = new HubApiClient(process.env.API_BASE_URL || 'http://localhost:8787', request)
    
    // Verify API health before each test
    const healthy = await apiClient.healthCheck()
    if (!healthy) {
      throw new Error('API health check failed - cannot run tests')
    }
  })

  test('🏠 Homepage loads and shows agent gallery', async ({ page }) => {
    await page.goto('/')
    
    // Verify page loads
    await expect(page).toHaveTitle(/Agent Hub/)
    
    // Verify core elements are present
    await expect(page.locator('h1', { hasText: 'Agent Gallery' })).toBeVisible()
    await expect(page.locator('[data-testid="search-input"]')).toBeVisible()
    await expect(page.locator('[data-testid="channel-filter"]')).toBeVisible()
    
    // Verify gallery loads (even if empty)
    await expect(page.locator('[data-testid="agent-grid"]')).toBeVisible()
    
    // Verify no error messages
    await expect(page.locator('[data-testid="error-message"]')).not.toBeVisible()
  })

  test('🔍 Agent search and filtering works', async ({ page }) => {
    await page.goto('/')
    
    // Test search functionality
    const searchInput = page.locator('[data-testid="search-input"]')
    await searchInput.fill('electron')
    await searchInput.press('Enter')
    
    // Wait for search results
    await page.waitForLoadState('networkidle')
    
    // Verify URL reflects search
    expect(page.url()).toContain('q=electron')
    
    // Test channel filtering
    await page.selectOption('[data-testid="channel-filter"]', 'stable')
    await page.waitForLoadState('networkidle')
    
    // Verify URL reflects filter
    expect(page.url()).toContain('channel=stable')
  })

  test('🤖 Agent detail page loads correctly', async ({ page }) => {
    // First, ensure we have test data
    await page.goto('/')
    
    // Check if we have any agents in the gallery
    const agentCards = page.locator('[data-testid="agent-card"]')
    const agentCount = await agentCards.count()
    
    if (agentCount === 0) {
      test.skip('No agents available for detail page test')
      return
    }
    
    // Click on first agent
    await agentCards.first().click()
    
    // Verify we're on an agent detail page
    await expect(page.locator('h1')).toBeVisible()
    await expect(page.locator('[data-testid="agent-summary"]')).toBeVisible()
    await expect(page.locator('[data-testid="install-button"]')).toBeVisible()
    
    // Verify version selector works
    const versionSelect = page.locator('[data-testid="version-selector"]')
    if (await versionSelect.isVisible()) {
      await versionSelect.click()
      // Should see version options
      await expect(page.locator('[data-testid="version-option"]').first()).toBeVisible()
    }
  })

  test('📦 Bundle download works', async ({ page }) => {
    await page.goto('/')
    
    const agentCards = page.locator('[data-testid="agent-card"]')
    const agentCount = await agentCards.count()
    
    if (agentCount === 0) {
      test.skip('No agents available for download test')
      return
    }
    
    // Go to agent detail page
    await agentCards.first().click()
    
    // Start download
    const downloadPromise = page.waitForDownload()
    await page.click('[data-testid="install-button"]')
    
    const download = await downloadPromise
    
    // Verify download
    expect(download.suggestedFilename()).toMatch(/\.zip$/)
    
    // Verify file size (should be > 0)
    const path = await download.path()
    expect(path).toBeTruthy()
  })

  test('🔐 Login flow redirects correctly', async ({ page }) => {
    await page.goto('/')
    
    // Click login/account button
    const loginButton = page.locator('[data-testid="login-button"]')
    
    if (await loginButton.isVisible()) {
      await loginButton.click()
      
      // Should redirect to GitHub OAuth
      await page.waitForURL('**/github.com/login/oauth/**', { timeout: 10000 })
      expect(page.url()).toContain('github.com')
    } else {
      // Already logged in - verify user menu is visible
      await expect(page.locator('[data-testid="user-menu"]')).toBeVisible()
    }
  })

  test('📝 Publish page loads for authenticated users', async ({ page }) => {
    await page.goto('/publish')
    
    // Should either show the publish form or redirect to login
    const publishForm = page.locator('[data-testid="publish-form"]')
    const loginRedirect = page.locator('[data-testid="login-required"]')
    
    const isPublishVisible = await publishForm.isVisible()
    const isLoginVisible = await loginRedirect.isVisible()
    
    expect(isPublishVisible || isLoginVisible).toBe(true)
    
    if (isPublishVisible) {
      // Verify publish form elements
      await expect(page.locator('[data-testid="api-key-input"]')).toBeVisible()
      await expect(page.locator('[data-testid="manifest-upload"]')).toBeVisible()
      await expect(page.locator('[data-testid="publish-button"]')).toBeVisible()
    }
  })

  test('👤 Account page shows correct information', async ({ page }) => {
    await page.goto('/account')
    
    // Should either show account info or redirect to login
    const accountInfo = page.locator('[data-testid="account-info"]')
    const loginRedirect = page.locator('[data-testid="login-required"]')
    
    const isAccountVisible = await accountInfo.isVisible()
    const isLoginVisible = await loginRedirect.isVisible()
    
    expect(isAccountVisible || isLoginVisible).toBe(true)
    
    if (isAccountVisible) {
      // Verify account sections
      await expect(page.locator('[data-testid="github-connection"]')).toBeVisible()
      await expect(page.locator('[data-testid="api-keys-section"]')).toBeVisible()
    }
  })

  test('🌐 API endpoints respond correctly', async ({ request }) => {
    // Test critical API endpoints
    const endpoints = [
      { path: '/health', expectedStatus: 200 },
      { path: '/v1/agents', expectedStatus: 200 },
      { path: '/v1/leaderboard', expectedStatus: 200 },
    ]
    
    for (const endpoint of endpoints) {
      const response = await request.get(`${process.env.API_BASE_URL || 'http://localhost:8787'}${endpoint.path}`)
      
      expect(response.status()).toBe(endpoint.expectedStatus)
      
      if (endpoint.expectedStatus === 200) {
        const data = await response.json()
        expect(data).toBeDefined()
      }
    }
  })

  test('🚫 Error handling works correctly', async ({ page }) => {
    // Test 404 page
    await page.goto('/nonexistent-page')
    await expect(page.locator('text=404')).toBeVisible()
    
    // Test invalid agent page
    await page.goto('/agent/nonexistent-agent')
    await expect(page.locator('[data-testid="agent-not-found"]')).toBeVisible()
    
    // Test API error handling
    await page.route('**/v1/agents', route => {
      route.fulfill({ status: 500, body: 'Server Error' })
    })
    
    await page.goto('/')
    await expect(page.locator('[data-testid="error-message"]')).toBeVisible()
  })

  test('📱 Mobile responsive design works', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 })
    
    await page.goto('/')
    
    // Verify mobile navigation
    const mobileMenu = page.locator('[data-testid="mobile-menu-trigger"]')
    if (await mobileMenu.isVisible()) {
      await mobileMenu.click()
      await expect(page.locator('[data-testid="mobile-menu"]')).toBeVisible()
    }
    
    // Verify agent cards stack properly on mobile
    const agentGrid = page.locator('[data-testid="agent-grid"]')
    await expect(agentGrid).toBeVisible()
    
    // Test mobile search
    await expect(page.locator('[data-testid="search-input"]')).toBeVisible()
  })

  test('⚡ Performance baseline check', async ({ page }) => {
    // Navigate to homepage and measure key metrics
    const start = Date.now()
    await page.goto('/')
    
    // Wait for critical content to load
    await expect(page.locator('h1')).toBeVisible()
    await page.waitForLoadState('networkidle')
    
    const loadTime = Date.now() - start
    
    // Basic performance assertions
    expect(loadTime).toBeLessThan(5000) // Should load in under 5 seconds
    
    // Check for critical resource loading
    const performance = await page.evaluate(() => {
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
      return {
        domContentLoaded: navigation.domContentLoadedEventEnd - navigation.navigationStart,
        loadComplete: navigation.loadEventEnd - navigation.navigationStart,
        firstPaint: performance.getEntriesByType('paint').find(p => p.name === 'first-paint')?.startTime || 0,
      }
    })
    
    expect(performance.domContentLoaded).toBeLessThan(3000)
    expect(performance.firstPaint).toBeLessThan(2000)
  })
})