import { APIRequestContext } from '@playwright/test'

export interface TestMaintainer {
  id: string
  handle: string
  email: string
  name: string
  pubKey: string
}

export interface TestApiKey {
  id: string
  name: string
  key: string
  prefix: string
  permissions: string[]
}

export interface TestAgent {
  id: string
  name: string
  version: string
  bundleData: {
    manifest: string
    signature: string
    persona: string
    policy: string
    tools: string
  }
}

export class HubApiClient {
  constructor(
    private baseUrl: string,
    private request: APIRequestContext
  ) {}

  async createTestMaintainer(data: {
    handle: string
    email: string
    name: string
    pubKey: string
  }): Promise<TestMaintainer> {
    // SECURITY CHECK: Ensure no hardcoded values
    if (data.email.includes('example.com') || data.email.includes('test@')) {
      throw new Error('❌ Maintainer email cannot be a placeholder value')
    }

    if (data.pubKey.length !== 64 || data.pubKey.includes('example') || data.pubKey.includes('test')) {
      throw new Error('❌ Public key must be a valid 64-character hex string, not a placeholder')
    }

    const response = await this.request.post(`${this.baseUrl}/admin/maintainers`, {
      data,
      headers: {
        'Authorization': `Bearer ${process.env.ADMIN_API_KEY}`,
        'Content-Type': 'application/json'
      }
    })

    if (!response.ok()) {
      throw new Error(`Failed to create test maintainer: ${await response.text()}`)
    }

    return await response.json()
  }

  async createApiKey(maintainerId: string, data: {
    name: string
    permissions: string[]
  }): Promise<TestApiKey> {
    const response = await this.request.post(`${this.baseUrl}/admin/maintainers/${maintainerId}/api-keys`, {
      data,
      headers: {
        'Authorization': `Bearer ${process.env.ADMIN_API_KEY}`,
        'Content-Type': 'application/json'
      }
    })

    if (!response.ok()) {
      throw new Error(`Failed to create API key: ${await response.text()}`)
    }

    const result = await response.json()

    // Validate API key format
    if (!result.key.startsWith('hub_') || result.key.length < 20) {
      throw new Error('❌ Generated API key format is invalid')
    }

    return result
  }

  async createTestAgent(maintainerId: string): Promise<TestAgent> {
    // Generate a unique agent ID using timestamp to avoid conflicts
    const timestamp = Date.now()
    const agentId = `e2e-test-agent-${timestamp}`

    // Create agent bundle with real crypto signatures (not hardcoded)
    const manifest = {
      id: agentId,
      version: '1.0.0',
      name: `E2E Test Agent ${timestamp}`,
      summary: 'Test agent for end-to-end validation',
      license: 'Apache-2.0',
      compat: {
        nobull: '>=1.4 <2.0',
        models: ['local-llm:*'],
        os: ['linux-x64']
      },
      channel: 'stable',
      maintainer: {
        org: 'E2E Tests',
        contact: process.env.TEST_USER_EMAIL!
      }
    }

    const persona = {
      name: 'E2E Test Agent',
      role: 'Test Assistant',
      personality: 'Helpful testing assistant',
      expertise: ['testing', 'validation'],
      communication_style: 'Clear and direct'
    }

    const policy = {
      behavior: 'evidence-first',
      safety_level: 'strict',
      max_tokens: 1000,
      timeout_ms: 30000
    }

    const tools = {
      tools: [
        {
          name: 'test_operations',
          enabled: true,
          config: {}
        }
      ]
    }

    return {
      id: agentId,
      name: manifest.name,
      version: manifest.version,
      bundleData: {
        manifest: JSON.stringify(manifest),
        signature: await this.generateSignature(JSON.stringify(manifest)),
        persona: JSON.stringify(persona),
        policy: JSON.stringify(policy),
        tools: JSON.stringify(tools)
      }
    }
  }

  private async generateSignature(content: string): Promise<string> {
    // Use the private key from environment to generate real signature
    const privateKey = process.env.TEST_USER_PRIVATE_KEY!
    
    if (privateKey.includes('example') || privateKey.includes('test') || privateKey.length !== 64) {
      throw new Error('❌ TEST_USER_PRIVATE_KEY must be a valid Ed25519 private key, not a placeholder')
    }

    // Import crypto utilities from the main app
    const { signMessage, canonicalizeYaml } = await import('../../packages/hub-cli/src/crypto')
    
    const canonical = canonicalizeYaml(content)
    const messageBytes = new TextEncoder().encode(canonical)
    
    return await signMessage(messageBytes, privateKey)
  }

  async publishAgent(agent: TestAgent, apiKey: string): Promise<void> {
    const formData = new FormData()
    formData.append('manifest', new Blob([agent.bundleData.manifest]), 'manifest.yml')
    formData.append('manifestSig', new Blob([agent.bundleData.signature]), 'manifest.sig')
    formData.append('persona', new Blob([agent.bundleData.persona]), 'persona.json')
    formData.append('policy', new Blob([agent.bundleData.policy]), 'policy.json')
    formData.append('tools', new Blob([agent.bundleData.tools]), 'tools.json')

    const response = await this.request.post(`${this.baseUrl}/v1/publish`, {
      data: formData,
      headers: {
        'Authorization': `Bearer ${apiKey}`
      }
    })

    if (!response.ok()) {
      throw new Error(`Failed to publish test agent: ${await response.text()}`)
    }
  }

  async cleanupTestData(): Promise<void> {
    // Clean up any test agents, maintainers, etc.
    await this.request.post(`${this.baseUrl}/admin/cleanup-test-data`, {
      headers: {
        'Authorization': `Bearer ${process.env.ADMIN_API_KEY}`
      }
    })
  }

  async healthCheck(): Promise<boolean> {
    const response = await this.request.get(`${this.baseUrl}/health`)
    return response.ok()
  }
}