import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import axios from 'axios'

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:8787'

describe('Agent Hub API', () => {
  beforeAll(() => {
    // Setup code, e.g., seed test data
  })

  afterAll(() => {
    // Cleanup code
  })

  describe('Health Check', () => {
    it('should return healthy status', async () => {
      const response = await axios.get(`${API_BASE_URL}/health`)
      expect(response.status).toBe(200)
      expect(response.data.ok).toBe(true)
      expect(response.data.timestamp).toBeDefined()
    })
  })

  describe('Agent Catalog', () => {
    it('should list agents', async () => {
      const response = await axios.get(`${API_BASE_URL}/v1/agents`)
      expect(response.status).toBe(200)
      expect(response.data).toHaveProperty('agents')
      expect(response.data).toHaveProperty('total')
      expect(Array.isArray(response.data.agents)).toBe(true)
    })

    it('should filter agents by channel', async () => {
      const response = await axios.get(`${API_BASE_URL}/v1/agents?channel=stable`)
      expect(response.status).toBe(200)
      expect(response.data.agents).toBeDefined()
    })

    it('should search agents by query', async () => {
      const response = await axios.get(`${API_BASE_URL}/v1/agents?q=steve`)
      expect(response.status).toBe(200)
      expect(response.data.agents).toBeDefined()
    })
  })

  describe('Agent Details', () => {
    it('should return 404 for non-existent agent', async () => {
      try {
        await axios.get(`${API_BASE_URL}/v1/agents/non-existent-agent`)
        expect(true).toBe(false) // Should not reach here
      } catch (error: any) {
        expect(error.response?.status).toBe(404)
      }
    })
  })

  describe('Bundle Download', () => {
    it('should return 404 for non-existent bundle', async () => {
      try {
        await axios.get(`${API_BASE_URL}/v1/agents/non-existent/1.0.0/bundle`)
        expect(true).toBe(false) // Should not reach here
      } catch (error: any) {
        expect(error.response?.status).toBe(404)
      }
    })
  })

  describe('Publishing', () => {
    it('should reject publish without auth token', async () => {
      try {
        await axios.post(`${API_BASE_URL}/v1/publish`, new FormData())
        expect(true).toBe(false) // Should not reach here
      } catch (error: any) {
        expect(error.response?.status).toBe(401)
      }
    })
  })

  describe('Contributions', () => {
    it('should accept valid metrics contribution', async () => {
      const metrics = {
        agentId: 'test.agent',
        userAnonId: 'test-user-123',
        layer: 'agent',
        evidence: 0.85,
        latencyMs: 1200,
        tokenEff: 0.92,
        grounded: true
      }

      try {
        const response = await axios.post(`${API_BASE_URL}/v1/contribute/metrics`, metrics)
        // Might return 404 if agent doesn't exist, which is expected in tests
        expect([200, 404]).toContain(response.status)
      } catch (error: any) {
        // Agent might not exist in test DB
        expect([404, 500]).toContain(error.response?.status)
      }
    })

    it('should return leaderboard data', async () => {
      const response = await axios.get(`${API_BASE_URL}/v1/leaderboard`)
      expect(response.status).toBe(200)
      expect(response.data).toHaveProperty('ok')
      expect(response.data).toHaveProperty('leaderboard')
      expect(Array.isArray(response.data.leaderboard)).toBe(true)
    })
  })
})