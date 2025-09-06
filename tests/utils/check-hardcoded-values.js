#!/usr/bin/env node

const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')

/**
 * CRITICAL QUALITY GATE: Check for hardcoded credentials, mock data, and placeholders
 * This script MUST pass for any release to be allowed.
 */

let errors = []

console.log('🔍 Scanning for hardcoded credentials and mock data...')

// Define patterns that should NEVER appear in production code
const FORBIDDEN_PATTERNS = [
  // Placeholder credentials
  { pattern: /"your-.*-here"/, description: 'Placeholder credential strings' },
  { pattern: /"example\w*"/, description: 'Example placeholder values' },
  { pattern: /test@example\.com/, description: 'Example email addresses' },
  { pattern: /localhost:\d+/, description: 'Hardcoded localhost URLs in production files', exclude: ['test', 'dev', 'config'] },
  
  // Mock data identifiers
  { pattern: /mock[A-Z]/, description: 'Mock data variables' },
  { pattern: /"mock-.*"/, description: 'Mock data strings' },
  { pattern: /mockUser|mockAgent|mockKey/, description: 'Mock objects' },
  
  // Hardcoded test credentials
  { pattern: /password.*[:=].*["'].*["']/, description: 'Hardcoded passwords' },
  { pattern: /secret.*[:=].*["'].{8,}["']/, description: 'Hardcoded secrets' },
  { pattern: /token.*[:=].*["'].{20,}["']/, description: 'Hardcoded tokens' },
  
  // Placeholder signatures/keys
  { pattern: /a1b2c3d4e5f6.*567890/, description: 'Example signature/key patterns' },
  { pattern: /123456789.*abcdef/, description: 'Sequential placeholder patterns' },
  
  // Lorem ipsum and placeholder text
  { pattern: /lorem ipsum/i, description: 'Lorem ipsum placeholder text' },
  { pattern: /placeholder\s+(text|content|data)/i, description: 'Explicit placeholder text' },
  
  // Development-only values that shouldn't reach production
  { pattern: /"dev.*secret"/, description: 'Development secrets' },
  { pattern: /"test.*token"/, description: 'Test tokens' },
]

// Files to check (exclude test files for most checks)
const FILES_TO_CHECK = {
  production: [
    'apps/**/*.ts',
    'apps/**/*.tsx', 
    'apps/**/*.js',
    'packages/**/*.ts',
    '*.ts',
    '*.js',
    '*.json',
    '.env.example'
  ],
  // More permissive for test files, but still check for real credentials leaking
  test: [
    'tests/**/*.ts',
    'e2e/**/*.ts'
  ]
}

function scanFiles(patterns, files, context = 'production') {
  const foundIssues = []
  
  try {
    const fileList = execSync(`find . ${files.map(f => `-path "./${f}"`).join(' -o ')} -type f`)
      .toString()
      .split('\n')
      .filter(f => f.length > 0)
      .filter(f => !f.includes('node_modules'))
      .filter(f => !f.includes('.git'))
      .filter(f => !f.includes('dist/'))
      .filter(f => !f.includes('build/'))
    
    for (const file of fileList) {
      if (!fs.existsSync(file)) continue
      
      const content = fs.readFileSync(file, 'utf8')
      const lines = content.split('\n')
      
      patterns.forEach(({ pattern, description, exclude = [] }) => {
        // Skip patterns if file type is excluded
        if (exclude.some(ex => file.includes(ex) && context === 'production')) {
          return
        }
        
        lines.forEach((line, index) => {
          if (pattern.test(line)) {
            foundIssues.push({
              file,
              line: index + 1,
              content: line.trim(),
              description,
              severity: 'ERROR'
            })
          }
        })
      })
    }
  } catch (error) {
    console.error('Error scanning files:', error.message)
  }
  
  return foundIssues
}

// Check specific files for critical issues
function checkSpecificFiles() {
  const issues = []
  
  // Check seed files for hardcoded data
  const seedFile = 'apps/hub-api/src/db/seed.ts'
  if (fs.existsSync(seedFile)) {
    const content = fs.readFileSync(seedFile, 'utf8')
    if (content.includes('example') || content.includes('test@') || content.includes('a1b2c3')) {
      issues.push({
        file: seedFile,
        line: 0,
        content: 'Seed file contains hardcoded mock data',
        description: 'Database seed contains placeholder values',
        severity: 'CRITICAL'
      })
    }
  }
  
  // Check example bundles for real signatures
  const exampleManifestSig = 'examples/bundles/steve-1.3.0/manifest.sig'
  if (fs.existsSync(exampleManifestSig)) {
    const content = fs.readFileSync(exampleManifestSig, 'utf8')
    if (content.includes('a1b2c3') || content.length < 64) {
      issues.push({
        file: exampleManifestSig,
        line: 0,
        content: 'Example bundle has placeholder signature',
        description: 'Example signature must be real or clearly marked as invalid',
        severity: 'ERROR'
      })
    }
  }
  
  // Check frontend for mock data
  const accountPage = 'apps/hub-web/app/account/page.tsx'
  if (fs.existsSync(accountPage)) {
    const content = fs.readFileSync(accountPage, 'utf8')
    if (content.includes('Mock data') || content.includes('hub_a1b2c3d4')) {
      issues.push({
        file: accountPage,
        line: 0,
        content: 'Account page contains mock API key data',
        description: 'Frontend should not have hardcoded mock data',
        severity: 'ERROR'
      })
    }
  }
  
  return issues
}

// Check environment configuration
function checkEnvironmentConfig() {
  const issues = []
  
  const envExample = '.env.example'
  if (fs.existsSync(envExample)) {
    const content = fs.readFileSync(envExample, 'utf8')
    
    // Check for obviously fake values that might leak to production
    const dangerousPatterns = [
      /your-.*-secret/,
      /your-.*-key/,
      /example-.*-token/
    ]
    
    const lines = content.split('\n')
    dangerousPatterns.forEach(pattern => {
      lines.forEach((line, index) => {
        if (pattern.test(line) && !line.startsWith('#')) {
          issues.push({
            file: envExample,
            line: index + 1,
            content: line,
            description: 'Environment example contains unsafe placeholder that could leak to production',
            severity: 'WARNING'
          })
        }
      })
    })
  }
  
  return issues
}

// Run all checks
console.log('📋 Checking production files...')
const productionIssues = scanFiles(FORBIDDEN_PATTERNS, FILES_TO_CHECK.production, 'production')

console.log('🧪 Checking test files for credential leaks...')
const testIssues = scanFiles(
  FORBIDDEN_PATTERNS.filter(p => p.description.includes('credential') || p.description.includes('secret')),
  FILES_TO_CHECK.test,
  'test'
)

console.log('🎯 Checking specific critical files...')
const specificIssues = checkSpecificFiles()

console.log('⚙️  Checking environment configuration...')
const envIssues = checkEnvironmentConfig()

// Combine all issues
const allIssues = [...productionIssues, ...testIssues, ...specificIssues, ...envIssues]

// Report results
if (allIssues.length === 0) {
  console.log('✅ No hardcoded credentials or mock data found!')
  process.exit(0)
} else {
  console.log(`\n❌ Found ${allIssues.length} issues that BLOCK release:\n`)
  
  const criticalIssues = allIssues.filter(i => i.severity === 'CRITICAL')
  const errorIssues = allIssues.filter(i => i.severity === 'ERROR')
  const warningIssues = allIssues.filter(i => i.severity === 'WARNING')
  
  if (criticalIssues.length > 0) {
    console.log('🚨 CRITICAL ISSUES (must fix):')
    criticalIssues.forEach(issue => {
      console.log(`   ${issue.file}:${issue.line} - ${issue.description}`)
      console.log(`   Content: ${issue.content}`)
      console.log('')
    })
  }
  
  if (errorIssues.length > 0) {
    console.log('💥 ERROR ISSUES (must fix):')
    errorIssues.forEach(issue => {
      console.log(`   ${issue.file}:${issue.line} - ${issue.description}`)
      console.log(`   Content: ${issue.content}`)
      console.log('')
    })
  }
  
  if (warningIssues.length > 0) {
    console.log('⚠️  WARNING ISSUES (should fix):')
    warningIssues.forEach(issue => {
      console.log(`   ${issue.file}:${issue.line} - ${issue.description}`)
      console.log(`   Content: ${issue.content}`)
      console.log('')
    })
  }
  
  console.log('🔧 TO FIX THESE ISSUES:')
  console.log('   1. Replace all hardcoded values with environment variables')
  console.log('   2. Use real test data generated from environment variables')
  console.log('   3. Mark example/demo data clearly as invalid')
  console.log('   4. Remove mock data from production code paths')
  console.log('')
  console.log('❌ QUALITY GATE FAILED - Fix all issues before release')
  
  process.exit(1)
}