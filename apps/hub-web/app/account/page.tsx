'use client'

import { useState, useEffect } from 'react'
import { Key, GitHub, Plus, Trash2, Eye, EyeOff, Copy } from 'lucide-react'

export default function AccountPage() {
  const [showNewKeyForm, setShowNewKeyForm] = useState(false)
  const [newKeyName, setNewKeyName] = useState('')
  const [showApiKey, setShowApiKey] = useState(false)
  const [generatedKey, setGeneratedKey] = useState('')

  // API Keys state - loads from real API
  const [apiKeys, setApiKeys] = useState<Array<{
    id: string
    name: string
    prefix: string
    permissions: string[]
    lastUsedAt: string | null
    createdAt: string
  }>>([])

  // Load API keys from backend on mount
  useEffect(() => {
    async function loadApiKeys() {
      try {
        // TODO: Replace with real API call
        // const response = await fetch('/api/auth/keys')
        // const keys = await response.json()
        // setApiKeys(keys)
        
        // For now, keep empty array until authentication is implemented
        setApiKeys([])
      } catch (error) {
        console.error('Failed to load API keys:', error)
      }
    }
    
    loadApiKeys()
  }, [])

  const handleDeleteKey = async (keyId: string) => {
    if (!confirm('Are you sure you want to delete this API key? This cannot be undone.')) {
      return
    }

    try {
      // TODO: Call real API to delete key
      // await fetch(`/api/auth/keys/${keyId}`, { method: 'DELETE' })
      
      setApiKeys(prev => prev.filter(key => key.id !== keyId))
      alert('API key deletion requires backend integration.')
    } catch (error) {
      console.error('Failed to delete API key:', error)
      alert('Failed to delete API key. Please try again.')
    }
  }

  const handleCreateKey = async () => {
    if (!newKeyName.trim()) return

    try {
      // TODO: Call real API to create key
      // const response = await fetch('/api/auth/keys', {
      //   method: 'POST',
      //   headers: { 'Content-Type': 'application/json' },
      //   body: JSON.stringify({ name: newKeyName, permissions: ['publish', 'read'] })
      // })
      // const { key } = await response.json()
      
      // For now, show placeholder until API integration
      alert('API key creation requires backend integration. Please connect your GitHub account first.')
      setShowNewKeyForm(false)
      setNewKeyName('')
    } catch (error) {
      console.error('Failed to create API key:', error)
      alert('Failed to create API key. Please try again.')
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    // Could show a toast notification here
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl" data-testid="account-page">
      <h1 className="text-3xl font-bold mb-8" data-testid="page-title">Account Settings</h1>

      {/* GitHub Connection */}
      <div className="border border-border rounded-lg p-6 mb-8" data-testid="github-section">
        <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
          <GitHub className="w-5 h-5" />
          GitHub Connection
        </h2>
        <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center">
              <GitHub className="w-5 h-5" />
            </div>
            <div>
              <div className="font-medium">Not Connected</div>
              <div className="text-sm text-muted-foreground">Connect your GitHub account to publish agents</div>
            </div>
          </div>
          <button className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors" data-testid="connect-github-btn">
            Connect GitHub
          </button>
        </div>
      </div>

      {/* API Keys */}
      <div className="border border-border rounded-lg p-6" data-testid="api-keys-section">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <Key className="w-5 h-5" />
            API Keys
          </h2>
          <button
            onClick={() => setShowNewKeyForm(true)}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
            data-testid="new-key-btn"
          >
            <Plus className="w-4 h-4" />
            New Key
          </button>
        </div>

        <p className="text-sm text-muted-foreground mb-6">
          API keys allow you to publish agents programmatically. Keep them secure and never share them publicly.
        </p>

        {/* New Key Form */}
        {showNewKeyForm && (
          <div className="border border-border rounded-lg p-4 mb-6 bg-muted/30" data-testid="new-key-form">
            <h3 className="font-medium mb-3">Create New API Key</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Key Name</label>
                <input
                  type="text"
                  placeholder="e.g., CLI Publishing, CI/CD Pipeline"
                  className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring"
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  data-testid="key-name-input"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Permissions</label>
                <div className="space-y-2">
                  <label className="flex items-center">
                    <input type="checkbox" className="mr-2" defaultChecked />
                    <span className="text-sm">publish - Upload and update agent bundles</span>
                  </label>
                  <label className="flex items-center">
                    <input type="checkbox" className="mr-2" defaultChecked />
                    <span className="text-sm">read - Access catalog and download bundles</span>
                  </label>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleCreateKey}
                  className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
                  data-testid="create-key-btn"
                >
                  Create Key
                </button>
                <button
                  onClick={() => setShowNewKeyForm(false)}
                  className="px-4 py-2 border border-border rounded-md hover:bg-muted/50 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Generated Key Display */}
        {generatedKey && showApiKey && (
          <div className="border border-green-200 bg-green-50 rounded-lg p-4 mb-6">
            <h3 className="font-medium text-green-800 mb-2">API Key Created</h3>
            <p className="text-sm text-green-700 mb-3">
              Save this key now - you won't be able to see it again!
            </p>
            <div className="flex items-center gap-2 p-3 bg-white border rounded font-mono text-sm">
              <span className="flex-1">{generatedKey}</span>
              <button
                onClick={() => copyToClipboard(generatedKey)}
                className="p-1 hover:bg-gray-100 rounded"
                title="Copy to clipboard"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Existing Keys */}
        <div className="space-y-4" data-testid="api-keys-list">
          {apiKeys.map((key) => (
            <div key={key.id} className="flex items-center justify-between p-4 border border-border rounded-lg" data-testid={`api-key-${key.id}`}>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-medium">{key.name}</span>
                  <code className="text-xs bg-muted px-2 py-1 rounded">{key.prefix}...</code>
                </div>
                <div className="text-sm text-muted-foreground space-x-4">
                  <span>Permissions: {key.permissions.join(', ')}</span>
                  <span>Created: {new Date(key.createdAt).toLocaleDateString()}</span>
                  {key.lastUsedAt && (
                    <span>Last used: {new Date(key.lastUsedAt).toLocaleDateString()}</span>
                  )}
                </div>
              </div>
              <button
                onClick={() => handleDeleteKey(key.id)}
                className="p-2 text-red-600 hover:bg-red-50 rounded transition-colors"
                title="Delete key"
                data-testid={`delete-key-${key.id}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        {apiKeys.length === 0 && !showNewKeyForm && (
          <div className="text-center py-8 text-muted-foreground">
            <Key className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>No API keys yet</p>
            <p className="text-sm">Create your first API key to start publishing agents</p>
          </div>
        )}
      </div>

      {/* Usage Instructions */}
      <div className="mt-8 p-4 bg-muted/30 rounded-lg">
        <h3 className="font-medium mb-2">Using Your API Key</h3>
        <div className="text-sm text-muted-foreground space-y-1">
          <p>• Set the <code>Authorization: Bearer YOUR_API_KEY</code> header when making API requests</p>
          <p>• Use the hub-cli tool: <code>hub publish /path/to/bundle --token YOUR_API_KEY</code></p>
          <p>• Store keys securely and rotate them regularly</p>
        </div>
      </div>
    </div>
  )
}