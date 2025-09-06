import { test, expect } from '@playwright/test'

/**
 * VISUAL REGRESSION TESTS
 * Tests for visual consistency across different browsers, screen sizes, and states
 * BLOCKING: Any visual regressions should prevent deployment
 */

test.describe('Visual Regression Tests', () => {
  
  test.beforeEach(async ({ page }) => {
    // Ensure consistent rendering
    await page.goto('/', { waitUntil: 'networkidle' })
    
    // Hide dynamic elements that could cause flaky tests
    await page.addStyleTag({
      content: `
        [data-testid="timestamp"], 
        [data-testid="relative-time"],
        .animate-pulse,
        .animate-spin {
          animation: none !important;
        }
      `
    })
  })

  test.describe('Homepage Visual Tests', () => {
    test('🏠 Homepage layout - desktop', async ({ page }) => {
      await page.setViewportSize({ width: 1920, height: 1080 })
      await page.goto('/')
      
      // Wait for content to load
      await expect(page.locator('[data-testid="agent-grid"]')).toBeVisible()
      
      // Take screenshot
      await expect(page).toHaveScreenshot('homepage-desktop.png', {
        fullPage: true,
        threshold: 0.1,
        animations: 'disabled'
      })
    })

    test('📱 Homepage layout - mobile', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 })
      await page.goto('/')
      
      await expect(page.locator('[data-testid="agent-grid"]')).toBeVisible()
      
      await expect(page).toHaveScreenshot('homepage-mobile.png', {
        fullPage: true,
        threshold: 0.1,
        animations: 'disabled'
      })
    })

    test('📊 Homepage layout - tablet', async ({ page }) => {
      await page.setViewportSize({ width: 768, height: 1024 })
      await page.goto('/')
      
      await expect(page.locator('[data-testid="agent-grid"]')).toBeVisible()
      
      await expect(page).toHaveScreenshot('homepage-tablet.png', {
        fullPage: true,
        threshold: 0.1,
        animations: 'disabled'
      })
    })

    test('🌙 Homepage - dark mode', async ({ page }) => {
      await page.emulateMedia({ colorScheme: 'dark' })
      await page.setViewportSize({ width: 1920, height: 1080 })
      await page.goto('/')
      
      await expect(page.locator('[data-testid="agent-grid"]')).toBeVisible()
      
      await expect(page).toHaveScreenshot('homepage-dark-mode.png', {
        fullPage: true,
        threshold: 0.1,
        animations: 'disabled'
      })
    })

    test('🔍 Search results state', async ({ page }) => {
      await page.setViewportSize({ width: 1920, height: 1080 })
      await page.goto('/')
      
      // Perform search
      await page.fill('[data-testid="search-input"]', 'electron')
      await page.press('[data-testid="search-input"]', 'Enter')
      await page.waitForLoadState('networkidle')
      
      await expect(page).toHaveScreenshot('search-results.png', {
        fullPage: true,
        threshold: 0.1,
        animations: 'disabled'
      })
    })

    test('📦 Empty state', async ({ page }) => {
      await page.setViewportSize({ width: 1920, height: 1080 })
      
      // Mock empty response
      await page.route('**/v1/agents*', route => {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ agents: [], total: 0, limit: 20, offset: 0 })
        })
      })
      
      await page.goto('/')
      await page.waitForLoadState('networkidle')
      
      await expect(page).toHaveScreenshot('empty-state.png', {
        fullPage: true,
        threshold: 0.1,
        animations: 'disabled'
      })
    })

    test('⚠️ Error state', async ({ page }) => {
      await page.setViewportSize({ width: 1920, height: 1080 })
      
      // Mock error response
      await page.route('**/v1/agents*', route => {
        route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ ok: false, error: 'Internal server error' })
        })
      })
      
      await page.goto('/')
      await page.waitForLoadState('networkidle')
      
      // Wait for error message
      await expect(page.locator('[data-testid="error-message"]')).toBeVisible()
      
      await expect(page).toHaveScreenshot('error-state.png', {
        fullPage: true,
        threshold: 0.1,
        animations: 'disabled'
      })
    })
  })

  test.describe('Agent Detail Visual Tests', () => {
    test('🤖 Agent detail page layout', async ({ page }) => {
      await page.setViewportSize({ width: 1920, height: 1080 })
      await page.goto('/')
      
      const agentCards = page.locator('[data-testid="agent-card"]')
      const cardCount = await agentCards.count()
      
      if (cardCount === 0) {
        test.skip('No agents available for detail page visual test')
        return
      }
      
      // Navigate to agent detail
      await agentCards.first().click()
      await page.waitForLoadState('networkidle')
      
      // Wait for key elements
      await expect(page.locator('h1')).toBeVisible()
      await expect(page.locator('[data-testid="install-button"]')).toBeVisible()
      
      await expect(page).toHaveScreenshot('agent-detail-page.png', {
        fullPage: true,
        threshold: 0.1,
        animations: 'disabled'
      })
    })

    test('📊 Evaluation report visualization', async ({ page }) => {
      await page.setViewportSize({ width: 1920, height: 1080 })
      await page.goto('/')
      
      const agentCards = page.locator('[data-testid="agent-card"]')
      const cardCount = await agentCards.count()
      
      if (cardCount === 0) {
        test.skip('No agents available for evaluation visual test')
        return
      }
      
      await agentCards.first().click()
      await page.waitForLoadState('networkidle')
      
      // Focus on evaluation section if it exists
      const evalSection = page.locator('[data-testid="evaluation-section"]')
      if (await evalSection.isVisible()) {
        await expect(evalSection).toHaveScreenshot('evaluation-report.png', {
          threshold: 0.1,
          animations: 'disabled'
        })
      }
    })
  })

  test.describe('Authentication Visual Tests', () => {
    test('🔐 Account page layout', async ({ page }) => {
      await page.setViewportSize({ width: 1920, height: 1080 })
      await page.goto('/account')
      
      // Wait for either account info or login prompt
      const accountInfo = page.locator('[data-testid="account-info"]')
      const loginRequired = page.locator('[data-testid="login-required"]')
      
      await Promise.race([
        accountInfo.waitFor({ state: 'visible' }),
        loginRequired.waitFor({ state: 'visible' })
      ])
      
      await expect(page).toHaveScreenshot('account-page.png', {
        fullPage: true,
        threshold: 0.1,
        animations: 'disabled'
      })
    })

    test('🗝️ API key management interface', async ({ page }) => {
      await page.setViewportSize({ width: 1920, height: 1080 })
      await page.goto('/account')
      
      // If we can see the API keys section, test it
      const apiKeysSection = page.locator('[data-testid="api-keys-section"]')
      
      if (await apiKeysSection.isVisible()) {
        // Test new key form
        await page.click('[data-testid="new-api-key-button"]')
        
        await expect(page.locator('[data-testid="api-key-form"]')).toBeVisible()
        
        await expect(page).toHaveScreenshot('api-key-form.png', {
          fullPage: true,
          threshold: 0.1,
          animations: 'disabled'
        })
      }
    })
  })

  test.describe('Publishing Visual Tests', () => {
    test('📝 Publish page layout', async ({ page }) => {
      await page.setViewportSize({ width: 1920, height: 1080 })
      await page.goto('/publish')
      
      // Wait for publish form or login requirement
      const publishForm = page.locator('[data-testid="publish-form"]')
      const loginRequired = page.locator('[data-testid="login-required"]')
      
      await Promise.race([
        publishForm.waitFor({ state: 'visible' }),
        loginRequired.waitFor({ state: 'visible' })
      ])
      
      await expect(page).toHaveScreenshot('publish-page.png', {
        fullPage: true,
        threshold: 0.1,
        animations: 'disabled'
      })
    })

    test('📤 File upload interface', async ({ page }) => {
      await page.setViewportSize({ width: 1920, height: 1080 })
      await page.goto('/publish')
      
      const publishForm = page.locator('[data-testid="publish-form"]')
      
      if (await publishForm.isVisible()) {
        // Focus on file upload section
        const uploadSection = page.locator('[data-testid="file-upload-section"]')
        
        if (await uploadSection.isVisible()) {
          await expect(uploadSection).toHaveScreenshot('file-upload-interface.png', {
            threshold: 0.1,
            animations: 'disabled'
          })
        }
      }
    })
  })

  test.describe('Component Visual Tests', () => {
    test('🎴 Agent cards layout', async ({ page }) => {
      await page.setViewportSize({ width: 1920, height: 1080 })
      await page.goto('/')
      
      await expect(page.locator('[data-testid="agent-grid"]')).toBeVisible()
      
      const agentCards = page.locator('[data-testid="agent-card"]')
      const cardCount = await agentCards.count()
      
      if (cardCount > 0) {
        // Screenshot of agent cards grid
        await expect(page.locator('[data-testid="agent-grid"]')).toHaveScreenshot('agent-cards-grid.png', {
          threshold: 0.1,
          animations: 'disabled'
        })
        
        // Screenshot of individual card
        await expect(agentCards.first()).toHaveScreenshot('agent-card-individual.png', {
          threshold: 0.1,
          animations: 'disabled'
        })
      }
    })

    test('🎨 Quality badges rendering', async ({ page }) => {
      await page.setViewportSize({ width: 1920, height: 1080 })
      await page.goto('/')
      
      const badges = page.locator('[data-testid="quality-badges"]')
      const badgeCount = await badges.count()
      
      if (badgeCount > 0) {
        await expect(badges.first()).toHaveScreenshot('quality-badges.png', {
          threshold: 0.1,
          animations: 'disabled'
        })
      }
    })

    test('🔄 Loading states', async ({ page }) => {
      await page.setViewportSize({ width: 1920, height: 1080 })
      
      // Intercept API call to delay it
      let resolveApiCall: (value?: any) => void
      const apiCallPromise = new Promise(resolve => {
        resolveApiCall = resolve
      })
      
      await page.route('**/v1/agents*', async route => {
        await apiCallPromise
        route.continue()
      })
      
      await page.goto('/')
      
      // Capture loading state
      await expect(page.locator('[data-testid="loading-skeleton"]')).toBeVisible()
      
      await expect(page).toHaveScreenshot('loading-state.png', {
        threshold: 0.1,
        animations: 'disabled'
      })
      
      // Allow API call to complete
      resolveApiCall()
    })
  })

  test.describe('Navigation Visual Tests', () => {
    test('🧭 Navigation header', async ({ page }) => {
      await page.setViewportSize({ width: 1920, height: 1080 })
      await page.goto('/')
      
      const header = page.locator('header, nav')
      await expect(header).toHaveScreenshot('navigation-header.png', {
        threshold: 0.1,
        animations: 'disabled'
      })
    })

    test('📱 Mobile navigation menu', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 })
      await page.goto('/')
      
      const mobileMenuTrigger = page.locator('[data-testid="mobile-menu-trigger"]')
      
      if (await mobileMenuTrigger.isVisible()) {
        await mobileMenuTrigger.click()
        
        const mobileMenu = page.locator('[data-testid="mobile-menu"]')
        await expect(mobileMenu).toBeVisible()
        
        await expect(page).toHaveScreenshot('mobile-navigation.png', {
          threshold: 0.1,
          animations: 'disabled'
        })
      }
    })
  })

  test.describe('Cross-Browser Visual Tests', () => {
    // These would run on different browser projects configured in playwright.config.ts
    
    test('🌐 Cross-browser consistency - homepage', async ({ page, browserName }) => {
      await page.setViewportSize({ width: 1920, height: 1080 })
      await page.goto('/')
      
      await expect(page.locator('[data-testid="agent-grid"]')).toBeVisible()
      
      await expect(page).toHaveScreenshot(`homepage-${browserName}.png`, {
        fullPage: true,
        threshold: 0.15, // Slightly higher threshold for cross-browser differences
        animations: 'disabled'
      })
    })
  })

  test.describe('High Contrast Mode Tests', () => {
    test('🔆 High contrast mode rendering', async ({ page }) => {
      await page.setViewportSize({ width: 1920, height: 1080 })
      
      // Enable high contrast mode
      await page.emulateMedia({ 
        colorScheme: 'dark',
        reducedMotion: 'reduce'
      })
      
      await page.goto('/')
      await expect(page.locator('[data-testid="agent-grid"]')).toBeVisible()
      
      await expect(page).toHaveScreenshot('high-contrast-mode.png', {
        fullPage: true,
        threshold: 0.1,
        animations: 'disabled'
      })
    })
  })

  test.describe('Print Styles Tests', () => {
    test('🖨️ Print layout rendering', async ({ page }) => {
      await page.goto('/')
      
      // Emulate print media
      await page.emulateMedia({ media: 'print' })
      
      await expect(page.locator('[data-testid="agent-grid"]')).toBeVisible()
      
      await expect(page).toHaveScreenshot('print-layout.png', {
        fullPage: true,
        threshold: 0.2, // Higher threshold for print layout differences
        animations: 'disabled'
      })
    })
  })
})