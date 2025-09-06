import { test, expect } from '@playwright/test'

/**
 * PERFORMANCE TESTS - Core Web Vitals
 * Tests performance metrics that directly impact user experience and SEO
 * BLOCKING: Performance below thresholds should prevent deployment
 */

// Performance thresholds (based on Google's Core Web Vitals)
const PERFORMANCE_THRESHOLDS = {
  // Largest Contentful Paint (LCP) - should be < 2.5s
  LCP: 2500,
  // First Input Delay (FID) - should be < 100ms  
  FID: 100,
  // Cumulative Layout Shift (CLS) - should be < 0.1
  CLS: 0.1,
  // First Contentful Paint (FCP) - should be < 1.8s
  FCP: 1800,
  // Time to Interactive (TTI) - should be < 3.8s
  TTI: 3800,
  // Total Blocking Time (TBT) - should be < 200ms
  TBT: 200
}

interface PerformanceMetrics {
  lcp?: number
  fid?: number
  cls?: number
  fcp?: number
  tti?: number
  tbt?: number
  loadTime: number
  domContentLoaded: number
  networkRequests: number
  totalResourceSize: number
}

test.describe('Core Web Vitals Performance', () => {
  
  test.beforeEach(async ({ page }) => {
    // Clear cache to ensure consistent testing
    await page.context().clearCookies()
    await page.context().clearPermissions()
  })

  test('🏠 Homepage performance meets Core Web Vitals', async ({ page }) => {
    const metrics = await measurePagePerformance(page, '/')
    
    // Log metrics for monitoring
    console.log('📊 Homepage Performance Metrics:', JSON.stringify(metrics, null, 2))
    
    // Assert Core Web Vitals thresholds
    if (metrics.lcp !== undefined) {
      expect(metrics.lcp).toBeLessThan(PERFORMANCE_THRESHOLDS.LCP)
      console.log(`✅ LCP: ${metrics.lcp}ms (threshold: ${PERFORMANCE_THRESHOLDS.LCP}ms)`)
    }
    
    if (metrics.fcp !== undefined) {
      expect(metrics.fcp).toBeLessThan(PERFORMANCE_THRESHOLDS.FCP)
      console.log(`✅ FCP: ${metrics.fcp}ms (threshold: ${PERFORMANCE_THRESHOLDS.FCP}ms)`)
    }
    
    if (metrics.cls !== undefined) {
      expect(metrics.cls).toBeLessThan(PERFORMANCE_THRESHOLDS.CLS)
      console.log(`✅ CLS: ${metrics.cls} (threshold: ${PERFORMANCE_THRESHOLDS.CLS})`)
    }
    
    // Additional performance checks
    expect(metrics.loadTime).toBeLessThan(5000) // Page should load within 5s
    expect(metrics.domContentLoaded).toBeLessThan(3000) // DOM ready within 3s
    expect(metrics.networkRequests).toBeLessThan(50) // Limit network requests
    expect(metrics.totalResourceSize).toBeLessThan(5 * 1024 * 1024) // Max 5MB total resources
  })

  test('🔍 Search performance under load', async ({ page }) => {
    await page.goto('/')
    
    // Measure search performance
    const searchStart = Date.now()
    
    await page.fill('[data-testid="search-input"]', 'electron')
    await page.press('[data-testid="search-input"]', 'Enter')
    
    // Wait for results
    await page.waitForLoadState('networkidle')
    
    const searchTime = Date.now() - searchStart
    
    expect(searchTime).toBeLessThan(2000) // Search should complete within 2s
    console.log(`🔍 Search completed in ${searchTime}ms`)
    
    // Measure rendering after search
    const renderMetrics = await page.evaluate(() => {
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
      const paintEntries = performance.getEntriesByType('paint')
      
      return {
        domContentLoaded: navigation.domContentLoadedEventEnd - navigation.navigationStart,
        firstPaint: paintEntries.find(p => p.name === 'first-paint')?.startTime || 0,
        firstContentfulPaint: paintEntries.find(p => p.name === 'first-contentful-paint')?.startTime || 0
      }
    })
    
    expect(renderMetrics.firstContentfulPaint).toBeLessThan(PERFORMANCE_THRESHOLDS.FCP)
  })

  test('🤖 Agent detail page performance', async ({ page }) => {
    // First navigate to homepage to get an agent
    await page.goto('/')
    
    const agentCards = page.locator('[data-testid="agent-card"]')
    const cardCount = await agentCards.count()
    
    if (cardCount === 0) {
      test.skip('No agents available for performance testing')
      return
    }
    
    // Navigate to agent detail and measure
    const navigationStart = Date.now()
    await agentCards.first().click()
    
    // Wait for key elements to load
    await expect(page.locator('h1')).toBeVisible()
    await expect(page.locator('[data-testid="install-button"]')).toBeVisible()
    
    const navigationTime = Date.now() - navigationStart
    expect(navigationTime).toBeLessThan(3000) // Navigation should be fast
    
    const metrics = await page.evaluate(() => {
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
      const paintEntries = performance.getEntriesByType('paint')
      
      return {
        loadTime: navigation.loadEventEnd - navigation.navigationStart,
        domContentLoaded: navigation.domContentLoadedEventEnd - navigation.navigationStart,
        firstContentfulPaint: paintEntries.find(p => p.name === 'first-contentful-paint')?.startTime || 0,
        resourceCount: performance.getEntriesByType('resource').length
      }
    })
    
    expect(metrics.firstContentfulPaint).toBeLessThan(PERFORMANCE_THRESHOLDS.FCP)
    expect(metrics.domContentLoaded).toBeLessThan(3000)
    expect(metrics.resourceCount).toBeLessThan(30)
  })

  test('📱 Mobile performance optimization', async ({ page }) => {
    // Set mobile viewport and simulate slow network
    await page.setViewportSize({ width: 375, height: 667 })
    
    // Simulate slow 3G network
    const client = await page.context().newCDPSession(page)
    await client.send('Network.emulateNetworkConditions', {
      offline: false,
      downloadThroughput: 500 * 1024 / 8, // 500 kbps
      uploadThroughput: 500 * 1024 / 8,
      latency: 400 // 400ms latency
    })
    
    const metrics = await measurePagePerformance(page, '/')
    
    // Mobile performance should still be reasonable on slow networks
    expect(metrics.fcp || 0).toBeLessThan(3000) // 3s on slow mobile
    expect(metrics.loadTime).toBeLessThan(8000) // 8s total load time
    
    console.log(`📱 Mobile performance on slow 3G: ${JSON.stringify(metrics, null, 2)}`)
    
    // Disable network throttling
    await client.send('Network.emulateNetworkConditions', {
      offline: false,
      downloadThroughput: -1,
      uploadThroughput: -1,
      latency: 0
    })
  })

  test('💾 Bundle download performance', async ({ page }) => {
    await page.goto('/')
    
    const agentCards = page.locator('[data-testid="agent-card"]')
    const cardCount = await agentCards.count()
    
    if (cardCount === 0) {
      test.skip('No agents available for download performance test')
      return
    }
    
    // Go to agent detail page
    await agentCards.first().click()
    
    // Time the download initiation
    const downloadStart = Date.now()
    
    const downloadPromise = page.waitForDownload({ timeout: 30000 })
    await page.click('[data-testid="install-button"]')
    
    const download = await downloadPromise
    const downloadTime = Date.now() - downloadStart
    
    // Download should start quickly (streaming)
    expect(downloadTime).toBeLessThan(5000)
    
    console.log(`📦 Bundle download initiated in ${downloadTime}ms`)
    
    // Verify download completes
    const path = await download.path()
    expect(path).toBeTruthy()
  })

  test('🔄 API response time performance', async ({ page, request }) => {
    const endpoints = [
      { path: '/health', name: 'Health Check' },
      { path: '/v1/agents', name: 'Agent List' },
      { path: '/v1/leaderboard', name: 'Leaderboard' }
    ]
    
    for (const endpoint of endpoints) {
      const start = Date.now()
      
      const response = await request.get(`${process.env.API_BASE_URL || 'http://localhost:8787'}${endpoint.path}`)
      
      const responseTime = Date.now() - start
      
      expect(response.status()).toBe(200)
      expect(responseTime).toBeLessThan(1000) // API should respond within 1s
      
      console.log(`🔄 ${endpoint.name}: ${responseTime}ms`)
    }
  })

  test('📊 Memory usage and leaks', async ({ page }) => {
    await page.goto('/')
    
    // Get initial memory usage
    const initialMetrics = await page.evaluate(() => {
      return {
        // @ts-ignore
        jsHeapSizeUsed: performance.memory?.usedJSHeapSize || 0,
        // @ts-ignore
        totalJSHeapSize: performance.memory?.totalJSHeapSize || 0,
        // @ts-ignore
        jsHeapSizeLimit: performance.memory?.jsHeapSizeLimit || 0
      }
    })
    
    // Simulate user interactions
    const agentCards = page.locator('[data-testid="agent-card"]')
    const cardCount = await agentCards.count()
    
    if (cardCount > 0) {
      // Navigate between pages multiple times
      for (let i = 0; i < Math.min(3, cardCount); i++) {
        await agentCards.nth(i).click()
        await page.waitForLoadState('networkidle')
        await page.goBack()
        await page.waitForLoadState('networkidle')
      }
    }
    
    // Force garbage collection if available
    await page.evaluate(() => {
      // @ts-ignore
      if (window.gc) {
        // @ts-ignore
        window.gc()
      }
    })
    
    // Check final memory usage
    const finalMetrics = await page.evaluate(() => {
      return {
        // @ts-ignore
        jsHeapSizeUsed: performance.memory?.usedJSHeapSize || 0,
        // @ts-ignore
        totalJSHeapSize: performance.memory?.totalJSHeapSize || 0
      }
    })
    
    // Memory shouldn't grow excessively
    const memoryGrowth = finalMetrics.jsHeapSizeUsed - initialMetrics.jsHeapSizeUsed
    const memoryGrowthMB = memoryGrowth / (1024 * 1024)
    
    expect(memoryGrowthMB).toBeLessThan(50) // Max 50MB growth
    
    console.log(`💾 Memory growth: ${memoryGrowthMB.toFixed(2)}MB`)
  })

  test('⚡ JavaScript performance and blocking time', async ({ page }) => {
    await page.goto('/')
    
    const performanceMetrics = await page.evaluate(() => {
      return new Promise(resolve => {
        // Wait for load event
        window.addEventListener('load', () => {
          setTimeout(() => {
            const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
            
            // Calculate Total Blocking Time (TBT) approximation
            const longTasks = performance.getEntriesByType('longtask')
            let totalBlockingTime = 0
            
            longTasks.forEach((task: any) => {
              if (task.duration > 50) {
                totalBlockingTime += task.duration - 50
              }
            })
            
            resolve({
              totalBlockingTime,
              longTaskCount: longTasks.length,
              domInteractive: navigation.domInteractive - navigation.navigationStart,
              domComplete: navigation.domComplete - navigation.navigationStart
            })
          }, 1000) // Wait 1s after load
        })
      })
    })
    
    const metrics = await performanceMetrics as any
    
    expect(metrics.totalBlockingTime).toBeLessThan(PERFORMANCE_THRESHOLDS.TBT)
    expect(metrics.longTaskCount).toBeLessThan(5) // Minimize long tasks
    expect(metrics.domInteractive).toBeLessThan(2000) // DOM should be interactive quickly
    
    console.log(`⚡ JS Performance: ${JSON.stringify(metrics, null, 2)}`)
  })

  test('🎨 CSS and render performance', async ({ page }) => {
    await page.goto('/')
    
    const renderMetrics = await page.evaluate(() => {
      const paintEntries = performance.getEntriesByType('paint')
      const layoutEntries = performance.getEntriesByType('layout-shift') as any[]
      
      let cumulativeLayoutShift = 0
      layoutEntries.forEach(entry => {
        cumulativeLayoutShift += entry.value
      })
      
      return {
        firstPaint: paintEntries.find(p => p.name === 'first-paint')?.startTime || 0,
        firstContentfulPaint: paintEntries.find(p => p.name === 'first-contentful-paint')?.startTime || 0,
        cumulativeLayoutShift,
        layoutShiftEntries: layoutEntries.length
      }
    })
    
    expect(renderMetrics.firstPaint).toBeLessThan(1500)
    expect(renderMetrics.firstContentfulPaint).toBeLessThan(PERFORMANCE_THRESHOLDS.FCP)
    expect(renderMetrics.cumulativeLayoutShift).toBeLessThan(PERFORMANCE_THRESHOLDS.CLS)
    
    console.log(`🎨 Render metrics: ${JSON.stringify(renderMetrics, null, 2)}`)
  })
})

// Helper function to measure comprehensive page performance
async function measurePagePerformance(page: any, url: string): Promise<PerformanceMetrics> {
  const startTime = Date.now()
  
  // Navigate to page
  await page.goto(url, { waitUntil: 'networkidle' })
  
  // Wait for core content to load
  await page.waitForSelector('[data-testid="agent-grid"], [data-testid="login-required"], [data-testid="error-message"]')
  
  const endTime = Date.now()
  
  // Get comprehensive performance metrics
  const metrics = await page.evaluate(() => {
    return new Promise(resolve => {
      // Wait for metrics to be available
      setTimeout(() => {
        const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
        const paintEntries = performance.getEntriesByType('paint')
        const resourceEntries = performance.getEntriesByType('resource')
        
        // Calculate total resource size
        let totalResourceSize = 0
        resourceEntries.forEach((resource: any) => {
          totalResourceSize += resource.transferSize || 0
        })
        
        // Get Core Web Vitals if available
        const lcpEntries = performance.getEntriesByType('largest-contentful-paint')
        const layoutShiftEntries = performance.getEntriesByType('layout-shift') as any[]
        
        let cumulativeLayoutShift = 0
        layoutShiftEntries.forEach(entry => {
          cumulativeLayoutShift += entry.value
        })
        
        resolve({
          lcp: lcpEntries.length > 0 ? lcpEntries[lcpEntries.length - 1].startTime : undefined,
          fcp: paintEntries.find(p => p.name === 'first-contentful-paint')?.startTime,
          cls: cumulativeLayoutShift,
          loadTime: navigation.loadEventEnd - navigation.navigationStart,
          domContentLoaded: navigation.domContentLoadedEventEnd - navigation.navigationStart,
          networkRequests: resourceEntries.length,
          totalResourceSize
        })
      }, 1000)
    })
  })
  
  return {
    ...await metrics,
    loadTime: endTime - startTime
  } as PerformanceMetrics
}