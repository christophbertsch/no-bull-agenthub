import axios, { AxiosInstance } from 'axios'
import type { 
  AgentListQuery, 
  AgentListResponse, 
  AgentDetail, 
  PublishResponse,
  ContributionMetric,
  EvalReport,
  ApiResponse
} from '@hub/types'

class HubApi {
  private client: AxiosInstance
  
  constructor(baseURL: string = process.env.HUB_API_URL || 'http://localhost:8787') {
    this.client = axios.create({
      baseURL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    })

    // Add response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response) {
          // Server responded with error status
          throw new Error(error.response.data?.error || `HTTP ${error.response.status}`)
        } else if (error.request) {
          // Network error
          throw new Error('Network error - please check your connection')
        } else {
          // Request setup error
          throw new Error(error.message)
        }
      }
    )
  }

  // Set auth token for authenticated requests
  setAuthToken(token: string) {
    this.client.defaults.headers.common['Authorization'] = `Bearer ${token}`
  }

  // Clear auth token
  clearAuthToken() {
    delete this.client.defaults.headers.common['Authorization']
  }

  // Catalog endpoints
  async listAgents(query: AgentListQuery = {}): Promise<AgentListResponse> {
    const response = await this.client.get('/v1/agents', { params: query })
    return response.data
  }

  async getAgent(id: string): Promise<AgentDetail> {
    const response = await this.client.get(`/v1/agents/${id}`)
    return response.data
  }

  async downloadBundle(id: string, version: string): Promise<Blob> {
    const response = await this.client.get(`/v1/agents/${id}/${version}/bundle`, {
      responseType: 'blob',
    })
    return response.data
  }

  async getEvalReport(id: string, version: string): Promise<EvalReport> {
    const response = await this.client.get(`/v1/agents/${id}/${version}/report`)
    return response.data
  }

  // Publishing endpoints
  async publishBundle(files: FormData): Promise<PublishResponse> {
    const response = await this.client.post('/v1/publish', files, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    return response.data
  }

  async getPublishStatus(versionId: string): Promise<any> {
    const response = await this.client.get(`/v1/publish/${versionId}/status`)
    return response.data
  }

  // Contribution endpoints
  async submitMetrics(metrics: ContributionMetric): Promise<ApiResponse> {
    const response = await this.client.post('/v1/contribute/metrics', metrics)
    return response.data
  }

  async getLeaderboard(params: { agentId?: string; layer?: string; limit?: number } = {}): Promise<any> {
    const response = await this.client.get('/v1/leaderboard', { params })
    return response.data
  }

  // Utility methods
  async healthCheck(): Promise<{ ok: boolean; timestamp: string }> {
    const response = await this.client.get('/health')
    return response.data
  }
}

// Create singleton instance
export const hubApi = new HubApi()

// Export for dependency injection in tests
export { HubApi }