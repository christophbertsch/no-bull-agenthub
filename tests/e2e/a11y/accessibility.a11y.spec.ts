import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

/**
 * ACCESSIBILITY TESTS
 * Tests WCAG compliance and accessibility standards
 * BLOCKING: Any accessibility violations should prevent deployment
 */

test.describe('Accessibility Compliance', () => {
  
  test.beforeEach(async ({ page }) => {
    // Set up accessibility testing
    await page.goto('/')
  })

  test('🌐 Homepage meets WCAG AA standards', async ({ page }) => {
    await page.goto('/')
    
    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze()

    expect(accessibilityScanResults.violations).toEqual([])
    
    // Log passes for documentation
    console.log(`✅ Accessibility scan passed with ${accessibilityScanResults.passes.length} successful checks`)
  })

  test('🔍 Search functionality is accessible', async ({ page }) => {
    await page.goto('/')
    
    // Test keyboard navigation to search
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab') // Navigate to search input
    
    const searchInput = page.locator('[data-testid="search-input"]')
    await expect(searchInput).toBeFocused()
    
    // Test screen reader labels
    const searchLabel = await searchInput.getAttribute('aria-label')
    expect(searchLabel).toBeTruthy()
    expect(searchLabel).toContain('search')
    
    // Test search with keyboard
    await searchInput.fill('electron')
    await page.keyboard.press('Enter')
    
    // Verify results are announced
    const resultsRegion = page.locator('[aria-live="polite"]')
    await expect(resultsRegion).toBeVisible()
    
    // Run axe scan on search results
    const searchResults = await new AxeBuilder({ page })
      .include('[data-testid="agent-grid"]')
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze()

    expect(searchResults.violations).toEqual([])
  })

  test('🤖 Agent cards have proper accessibility', async ({ page }) => {
    await page.goto('/')
    
    const agentCards = page.locator('[data-testid="agent-card"]')
    const cardCount = await agentCards.count()
    
    if (cardCount === 0) {
      test.skip('No agent cards available for accessibility testing')
      return
    }
    
    // Test first agent card
    const firstCard = agentCards.first()
    
    // Should have proper heading structure
    const cardHeading = firstCard.locator('h2, h3, h4')
    await expect(cardHeading).toBeVisible()
    
    // Should have descriptive text
    const cardSummary = firstCard.locator('[data-testid="agent-summary"]')
    await expect(cardSummary).toBeVisible()
    
    // Install button should be accessible
    const installButton = firstCard.locator('[data-testid="install-button"]')
    const buttonLabel = await installButton.getAttribute('aria-label')
    expect(buttonLabel || await installButton.textContent()).toMatch(/install|download/i)
    
    // Test keyboard navigation
    await installButton.focus()
    await expect(installButton).toBeFocused()
    
    // Test high contrast mode
    await page.emulateMedia({ colorScheme: 'dark' })
    
    const darkModeResults = await new AxeBuilder({ page })
      .include('[data-testid="agent-card"]')
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze()

    expect(darkModeResults.violations).toEqual([])
  })

  test('📝 Agent detail page accessibility', async ({ page }) => {
    await page.goto('/')
    
    const agentCards = page.locator('[data-testid="agent-card"]')
    const cardCount = await agentCards.count()
    
    if (cardCount === 0) {
      test.skip('No agents available for detail page accessibility test')
      return
    }
    
    // Navigate to agent detail
    await agentCards.first().click()
    
    // Test heading hierarchy
    const h1 = page.locator('h1')
    await expect(h1).toBeVisible()
    
    const headings = await page.locator('h1, h2, h3, h4, h5, h6').all()
    
    // Verify logical heading order
    let previousLevel = 0
    for (const heading of headings) {
      const tagName = await heading.evaluate(el => el.tagName.toLowerCase())
      const currentLevel = parseInt(tagName.substring(1))
      
      if (previousLevel > 0) {
        // Should not skip heading levels
        expect(currentLevel - previousLevel).toBeLessThanOrEqual(1)
      }
      
      previousLevel = currentLevel
    }
    
    // Test version selector accessibility
    const versionSelector = page.locator('[data-testid="version-selector"]')
    if (await versionSelector.isVisible()) {
      const selectorLabel = await versionSelector.getAttribute('aria-label')
      expect(selectorLabel).toBeTruthy()
      
      // Test keyboard operation
      await versionSelector.focus()
      await page.keyboard.press('ArrowDown')
      
      // Should show options
      await expect(page.locator('[role="listbox"], [role="menu"]')).toBeVisible()
    }
    
    // Run comprehensive accessibility scan
    const detailPageResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze()

    expect(detailPageResults.violations).toEqual([])
  })

  test('🔐 Authentication forms are accessible', async ({ page, context }) => {
    // Clear session to test login form
    await context.clearCookies()
    
    await page.goto('/account')
    
    // Should show login requirement
    const loginSection = page.locator('[data-testid="login-required"]')
    if (await loginSection.isVisible()) {
      const loginButton = page.locator('[data-testid="login-button"]')
      
      // Test button accessibility
      const buttonText = await loginButton.textContent()
      expect(buttonText).toMatch(/login|sign in/i)
      
      // Should have proper role and state
      const buttonRole = await loginButton.getAttribute('role')
      expect(buttonRole === null || buttonRole === 'button').toBe(true)
      
      // Test keyboard navigation
      await loginButton.focus()
      await expect(loginButton).toBeFocused()
      
      await page.keyboard.press('Enter')
      
      // Should initiate OAuth flow
      await page.waitForURL('**/github.com/login/**', { timeout: 10000 })
    }
    
    // Test API key form accessibility
    await page.goto('/account')
    
    if (await page.locator('[data-testid="new-api-key-button"]').isVisible()) {
      await page.click('[data-testid="new-api-key-button"]')
      
      // Test form labels and structure
      const nameInput = page.locator('[data-testid="api-key-name"]')
      const nameLabel = await nameInput.getAttribute('aria-label') || 
                       await page.locator('label[for="api-key-name"]').textContent()
      
      expect(nameLabel).toBeTruthy()
      expect(nameLabel).toMatch(/name/i)
      
      // Test checkbox accessibility
      const publishPermission = page.locator('[data-testid="permission-publish"]')
      const checkboxLabel = await publishPermission.getAttribute('aria-label') ||
                           await page.locator('label[for*="permission-publish"]').textContent()
      
      expect(checkboxLabel).toBeTruthy()
    }
  })

  test('📱 Mobile accessibility', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 })
    
    await page.goto('/')
    
    // Test mobile navigation accessibility
    const mobileMenuTrigger = page.locator('[data-testid="mobile-menu-trigger"]')
    
    if (await mobileMenuTrigger.isVisible()) {
      // Should have proper ARIA attributes
      const expanded = await mobileMenuTrigger.getAttribute('aria-expanded')
      expect(expanded).toBe('false')
      
      const controls = await mobileMenuTrigger.getAttribute('aria-controls')
      expect(controls).toBeTruthy()
      
      // Test menu toggle
      await mobileMenuTrigger.click()
      
      const expandedAfter = await mobileMenuTrigger.getAttribute('aria-expanded')
      expect(expandedAfter).toBe('true')
      
      const mobileMenu = page.locator(`#${controls}`)
      await expect(mobileMenu).toBeVisible()
    }
    
    // Run mobile accessibility scan
    const mobileResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze()

    expect(mobileResults.violations).toEqual([])
  })

  test('🎨 Color contrast compliance', async ({ page }) => {
    await page.goto('/')
    
    // Test both light and dark modes
    const modes = ['light', 'dark']
    
    for (const mode of modes) {
      await page.emulateMedia({ colorScheme: mode as 'light' | 'dark' })
      
      const contrastResults = await new AxeBuilder({ page })
        .withTags(['wcag2aa'])
        .withRules(['color-contrast'])
        .analyze()

      expect(contrastResults.violations).toEqual([])
      
      console.log(`✅ Color contrast passed for ${mode} mode`)
    }
  })

  test('⌨️ Keyboard navigation completeness', async ({ page }) => {
    await page.goto('/')
    
    // Test tab order and focus management
    const focusableElements = await page.locator('a, button, input, select, textarea, [tabindex]:not([tabindex="-1"])').all()
    
    let tabIndex = 0
    for (const element of focusableElements.slice(0, 10)) { // Test first 10 elements
      if (await element.isVisible()) {
        await element.focus()
        await expect(element).toBeFocused()
        
        // Verify focus is visible
        const focusVisible = await element.evaluate(el => {
          const styles = getComputedStyle(el, ':focus-visible')
          return styles.outline !== 'none' || styles.boxShadow !== 'none'
        })
        
        expect(focusVisible).toBe(true)
        tabIndex++
      }
    }
    
    expect(tabIndex).toBeGreaterThan(0)
  })

  test('🔊 Screen reader compatibility', async ({ page }) => {
    await page.goto('/')
    
    // Test ARIA landmarks
    const landmarks = await page.locator('[role="banner"], [role="main"], [role="contentinfo"], [role="navigation"], header, main, footer, nav').all()
    expect(landmarks.length).toBeGreaterThan(0)
    
    // Test heading structure for screen readers
    const headings = await page.locator('h1, h2, h3, h4, h5, h6').all()
    expect(headings.length).toBeGreaterThan(0)
    
    // Test alt text on images
    const images = await page.locator('img').all()
    for (const img of images) {
      const alt = await img.getAttribute('alt')
      const ariaLabel = await img.getAttribute('aria-label')
      const role = await img.getAttribute('role')
      
      // Images should have alt text, aria-label, or be marked decorative
      expect(alt !== null || ariaLabel !== null || role === 'presentation').toBe(true)
    }
    
    // Test live regions for dynamic content
    const liveRegions = await page.locator('[aria-live]').all()
    expect(liveRegions.length).toBeGreaterThan(0)
    
    // Test form labels
    const inputs = await page.locator('input, select, textarea').all()
    for (const input of inputs) {
      const label = await input.getAttribute('aria-label')
      const labelledBy = await input.getAttribute('aria-labelledby')
      const id = await input.getAttribute('id')
      
      // Should have label, aria-label, or aria-labelledby
      const hasLabel = label !== null || 
                      labelledBy !== null || 
                      (id && await page.locator(`label[for="${id}"]`).count() > 0)
      
      expect(hasLabel).toBe(true)
    }
  })

  test('🎯 Focus management on navigation', async ({ page }) => {
    await page.goto('/')
    
    const agentCards = page.locator('[data-testid="agent-card"]')
    const cardCount = await agentCards.count()
    
    if (cardCount === 0) {
      test.skip('No agent cards for focus management test')
      return
    }
    
    // Focus first agent card link
    const firstCardLink = agentCards.first().locator('a').first()
    await firstCardLink.focus()
    await expect(firstCardLink).toBeFocused()
    
    // Navigate to agent detail
    await firstCardLink.click()
    
    // Focus should move to main heading
    const mainHeading = page.locator('h1').first()
    await expect(mainHeading).toBeInViewport()
    
    // Test skip link functionality if present
    const skipLink = page.locator('a[href="#main"], [data-testid="skip-link"]')
    if (await skipLink.isVisible()) {
      await skipLink.focus()
      await skipLink.click()
      
      const mainContent = page.locator('#main, main, [role="main"]')
      await expect(mainContent).toBeInViewport()
    }
  })

  test('📋 Form validation accessibility', async ({ page }) => {
    await page.goto('/publish')
    
    const publishForm = page.locator('[data-testid="publish-form"]')
    
    if (await publishForm.isVisible()) {
      // Test required field validation
      const submitButton = page.locator('[data-testid="publish-button"]')
      await submitButton.click()
      
      // Error messages should be accessible
      const errorMessages = page.locator('[role="alert"], .error, [aria-invalid="true"]')
      const errorCount = await errorMessages.count()
      
      if (errorCount > 0) {
        for (let i = 0; i < errorCount; i++) {
          const error = errorMessages.nth(i)
          
          // Error should be visible and descriptive
          await expect(error).toBeVisible()
          
          const errorText = await error.textContent()
          expect(errorText).toBeTruthy()
          expect(errorText!.length).toBeGreaterThan(3)
        }
      }
    }
  })
})