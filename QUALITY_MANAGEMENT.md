# 🔒 Agent Hub Quality Management System

## ⚠️ CRITICAL: Quality Gates MUST Pass Before Release

This document outlines the comprehensive quality management system that **BLOCKS ALL RELEASES** until every quality check passes.

## 🚨 Quality Gate Violations Found

**The following BLOCKING issues were identified in the codebase:**

### ❌ CRITICAL ISSUES - Must Fix Immediately

1. **Hardcoded mock data in seed file** (`apps/hub-api/src/db/seed.ts`)
   - Contains placeholder values like 'test@', 'example', 'a1b2c3'
   - **Fix**: Replace with environment-driven test data

2. **Placeholder signature in example bundle** (`examples/bundles/steve-1.3.0/manifest.sig`)
   - Contains hardcoded 'a1b2c3' placeholder signature
   - **Fix**: Use real signature or mark as clearly invalid

3. **Mock data in frontend** (`apps/hub-web/app/account/page.tsx`)
   - Contains hardcoded mock API keys like 'hub_a1b2c3d4'
   - **Fix**: Remove mock data, use dynamic loading states

4. **Missing environment variable validation**
   - No verification that test credentials are real, not placeholders
   - **Fix**: Add validation in global setup

---

## 🏗️ Quality Management Architecture

### Quality Gates (All Must Pass)

1. **🔒 Security & Credentials Check**
   - Hardcoded credentials detection
   - Mock data elimination
   - Security vulnerability scanning
   - Environment variable validation

2. **🔍 Code Quality**
   - ESLint compliance
   - TypeScript compilation
   - Code formatting standards
   - Import/export consistency

3. **🧪 Unit Tests**
   - 100% test execution
   - Coverage thresholds
   - No skipped tests
   - Performance benchmarks

4. **🏗️ Build Verification**
   - All packages build successfully
   - Bundle size limits enforced
   - Output integrity checks
   - Dependency validation

5. **🔥 Smoke Tests**
   - Critical user journeys
   - API endpoint availability
   - Database connectivity
   - Core functionality validation

6. **♿ Accessibility Tests**
   - WCAG AA compliance
   - Screen reader compatibility
   - Keyboard navigation
   - Color contrast validation

7. **⚡ Performance Tests**
   - Core Web Vitals thresholds
   - Load time requirements
   - Memory leak detection
   - Bundle optimization

8. **👁️ Visual Regression Tests**
   - Cross-browser consistency
   - Responsive design validation
   - Component rendering integrity
   - Theme/dark mode support

9. **🔐 Authentication Tests**
   - OAuth flow validation
   - API key management
   - Session handling
   - Security boundary enforcement

---

## 🚀 Quick Start

### Local Development Setup

```bash
# 1. Install dependencies
pnpm install

# 2. Setup environment variables (CRITICAL - USE REAL VALUES)
cp .env.example .env
# Edit .env with REAL credentials (no placeholders!)

# 3. Start test services
pnpm docker:test:up

# 4. Run quality check
pnpm quality:check

# 5. Run all quality gates
pnpm quality:gates
```

### Environment Variables Setup

**⚠️ CRITICAL**: You MUST use real credentials, not placeholders

```bash
# GitHub OAuth (REAL app credentials)
GITHUB_CLIENT_ID=your_real_github_client_id
GITHUB_CLIENT_SECRET=your_real_github_client_secret

# Test User Credentials (REAL GitHub account)
TEST_USER_EMAIL=real-user@example.com
TEST_USER_GITHUB_USERNAME=real_github_username
TEST_USER_GITHUB_PASSWORD=real_password_or_token

# Crypto Keys (REAL Ed25519 keys)
TEST_USER_PUBLIC_KEY=64_char_hex_public_key
TEST_USER_PRIVATE_KEY=64_char_hex_private_key

# Database (can be local)
DATABASE_URL=postgresql://postgres:postgres@localhost:5433/agenthub_test
```

---

## 📋 Running Tests Locally

### Individual Test Suites

```bash
# Security and credentials check
pnpm quality:check

# Smoke tests (critical paths)
pnpm test:smoke

# Accessibility tests
pnpm test:a11y

# Performance tests
pnpm test:perf

# Visual regression tests
pnpm test:visual

# Authentication flow tests
pnpm test:auth

# All E2E tests
pnpm test:e2e
```

### Interactive Testing

```bash
# Open Playwright UI for debugging
pnpm test:e2e:ui

# Run specific test file
npx playwright test tests/e2e/smoke/critical-paths.spec.ts

# Debug mode
npx playwright test --debug
```

---

## 🔧 Fixing Quality Gate Failures

### 1. Security & Credentials Failures

**Error**: `❌ Found placeholder credentials`
```bash
# Check what was found
node tests/utils/check-hardcoded-values.js

# Common fixes:
# - Replace 'your-*-here' with real values
# - Remove 'example.com' emails from production code
# - Replace 'a1b2c3' placeholder patterns
# - Use environment variables instead of hardcoded values
```

### 2. Accessibility Failures

**Error**: `❌ WCAG AA violations found`
```bash
# Run accessibility tests to see violations
pnpm test:a11y

# Common fixes:
# - Add alt text to images
# - Ensure proper heading hierarchy (h1->h2->h3)
# - Add aria-labels to form inputs
# - Ensure keyboard navigation works
# - Fix color contrast issues
```

### 3. Performance Failures

**Error**: `❌ Core Web Vitals threshold exceeded`
```bash
# Check performance metrics
pnpm test:perf

# Common fixes:
# - Optimize images (use WebP, proper sizing)
# - Code splitting (lazy load components)
# - Remove unused dependencies
# - Optimize API responses
# - Add proper loading states
```

### 4. Visual Regression Failures

**Error**: `❌ Visual differences detected`
```bash
# View visual diffs
npx playwright show-report

# Common fixes:
# - Update baseline screenshots if changes are intentional
# - Fix responsive design issues
# - Ensure consistent styling across browsers
# - Handle dynamic content properly
```

---

## 🚫 Quality Gate Enforcement

### In CI/CD

The quality gates workflow (`quality-gates.yml`) **BLOCKS ALL DEPLOYMENTS** until:

1. ✅ All security scans pass
2. ✅ All code quality checks pass  
3. ✅ All tests pass (unit + E2E)
4. ✅ All accessibility requirements met
5. ✅ All performance thresholds met
6. ✅ All visual regression tests pass
7. ✅ All authentication flows work

### Bypass Protection

**❌ BYPASSING QUALITY GATES IS FORBIDDEN**

- No force-merging without passing tests
- No emergency deployments without quality validation
- No "temporary" placeholder values
- No "TODO: fix later" for security issues

### Override Process (Emergency Only)

In true emergencies, quality gate overrides require:

1. **Executive approval** (CTO/VP Engineering)
2. **Documented risk assessment**
3. **Immediate remediation plan**
4. **Post-incident quality debt paydown**

---

## 📊 Quality Metrics & Monitoring

### Performance Thresholds

| Metric | Threshold | Rationale |
|--------|-----------|-----------|
| LCP (Largest Contentful Paint) | < 2.5s | Google Core Web Vitals |
| FCP (First Contentful Paint) | < 1.8s | User experience |
| CLS (Cumulative Layout Shift) | < 0.1 | Visual stability |
| TTI (Time to Interactive) | < 3.8s | Interactivity |
| Bundle Size | < 2MB | Mobile performance |

### Accessibility Standards

- **WCAG AA compliance** (all pages)
- **Keyboard navigation** (all interactive elements)
- **Screen reader support** (proper ARIA)
- **Color contrast ratio** ≥ 4.5:1

### Security Requirements

- **Zero hardcoded credentials**
- **Zero placeholder values in production paths**
- **All dependencies security-scanned**
- **Authentication flows verified**

---

## 🛠️ Development Workflow

### Before Committing

```bash
# 1. Check for hardcoded values
pnpm quality:check

# 2. Run local quality gates
pnpm quality:gates

# 3. Fix any issues found
# 4. Commit only after all checks pass
```

### Pull Request Requirements

- ✅ All quality gates pass in CI
- ✅ No placeholder credentials
- ✅ No mock data in production paths
- ✅ Performance regression check
- ✅ Accessibility validation
- ✅ Visual consistency verification

### Release Process

1. **Quality gate validation** (automated)
2. **Security review** (if sensitive changes)
3. **Performance impact assessment**
4. **Staged deployment** (staging → production)
5. **Post-deployment verification**

---

## 📞 Getting Help

### Common Issues

**Q: Tests failing on `localhost` URLs in production?**
A: Check for hardcoded `localhost` in non-test files

**Q: Visual tests failing after UI changes?**  
A: Update baseline screenshots: `npx playwright test --update-snapshots`

**Q: Authentication tests failing?**
A: Verify GitHub OAuth app is configured correctly and test credentials are real

**Q: Performance tests failing?**
A: Check bundle size, optimize imports, enable code splitting

### Support Channels

- **Slack**: `#quality-engineering`
- **Issues**: [GitHub Issues](https://github.com/nobull/agent-hub/issues)
- **Docs**: [Quality Management Wiki](internal-wiki-link)

---

## 📈 Continuous Improvement

### Quality Metrics Dashboard

- **Test execution trends**
- **Performance regression tracking**  
- **Accessibility score improvements**
- **Security vulnerability resolution time**

### Regular Reviews

- **Weekly**: Quality metrics review
- **Monthly**: Quality gate effectiveness assessment
- **Quarterly**: Testing strategy optimization

---

## 🔒 Security Notice

**This quality management system is a SECURITY CONTROL.**

- Bypassing quality gates introduces security risks
- Hardcoded credentials are a critical vulnerability
- Mock data can lead to data leaks
- Performance issues can enable DoS attacks

**Report security concerns immediately to security@nobull.ai**

---

## ✅ Quality Gate Checklist

Before any deployment:

- [ ] Security scan passes (no hardcoded credentials)
- [ ] All unit tests pass (100% execution)
- [ ] Smoke tests pass (critical paths work)
- [ ] Accessibility tests pass (WCAG AA compliance)
- [ ] Performance tests pass (Core Web Vitals met)
- [ ] Visual regression tests pass (UI consistency)
- [ ] Authentication tests pass (OAuth + API keys work)
- [ ] Build verification passes (all artifacts created)
- [ ] Code quality checks pass (lint + typecheck)

**Only deploy when ALL checkboxes are ✅**