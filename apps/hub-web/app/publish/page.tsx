'use client'

import { useState } from 'react'
import { Upload, CheckCircle, XCircle, Clock, FileText, Key, Shield } from 'lucide-react'
import { hubApi } from '@/lib/api'

interface FileUpload {
  file: File | null
  status: 'empty' | 'valid' | 'invalid'
  error?: string
}

interface UploadFiles {
  manifest: FileUpload
  manifestSig: FileUpload
  persona: FileUpload
  policy: FileUpload
  tools: FileUpload
  pack?: FileUpload
}

export default function PublishPage() {
  const [files, setFiles] = useState<UploadFiles>({
    manifest: { file: null, status: 'empty' },
    manifestSig: { file: null, status: 'empty' },
    persona: { file: null, status: 'empty' },
    policy: { file: null, status: 'empty' },
    tools: { file: null, status: 'empty' },
    pack: { file: null, status: 'empty' },
  })
  
  const [apiKey, setApiKey] = useState('')
  const [publishing, setPublishing] = useState(false)
  const [result, setResult] = useState<{ success: boolean; message: string; versionId?: string } | null>(null)

  const handleFileChange = (key: keyof UploadFiles, file: File | null) => {
    if (!file) {
      setFiles(prev => ({
        ...prev,
        [key]: { file: null, status: 'empty' }
      }))
      return
    }

    // Basic validation
    let status: 'valid' | 'invalid' = 'valid'
    let error: string | undefined

    // Validate file extensions
    const expectedExtensions: Record<string, string[]> = {
      manifest: ['.yml', '.yaml'],
      manifestSig: ['.sig'],
      persona: ['.json'],
      policy: ['.json'],
      tools: ['.json'],
      pack: ['.sqlite', '.db'],
    }

    if (expectedExtensions[key]) {
      const ext = '.' + file.name.split('.').pop()?.toLowerCase()
      if (!expectedExtensions[key].includes(ext)) {
        status = 'invalid'
        error = `Expected ${expectedExtensions[key].join(' or ')} file`
      }
    }

    // Validate JSON files
    if (key.endsWith('.json') || ['persona', 'policy', 'tools'].includes(key)) {
      const reader = new FileReader()
      reader.onload = (e) => {
        try {
          JSON.parse(e.target?.result as string)
          setFiles(prev => ({
            ...prev,
            [key]: { file, status: 'valid' }
          }))
        } catch {
          setFiles(prev => ({
            ...prev,
            [key]: { file, status: 'invalid', error: 'Invalid JSON format' }
          }))
        }
      }
      reader.readAsText(file)
      return
    }

    setFiles(prev => ({
      ...prev,
      [key]: { file, status, error }
    }))
  }

  const handlePublish = async () => {
    if (!apiKey.trim()) {
      alert('Please enter your API key')
      return
    }

    // Validate required files
    const requiredFiles = ['manifest', 'manifestSig', 'persona', 'policy', 'tools'] as const
    const missingFiles = requiredFiles.filter(key => !files[key].file)
    
    if (missingFiles.length > 0) {
      alert(`Please upload all required files: ${missingFiles.join(', ')}`)
      return
    }

    // Check for validation errors
    const invalidFiles = Object.entries(files)
      .filter(([_, upload]) => upload.status === 'invalid')
      .map(([key]) => key)

    if (invalidFiles.length > 0) {
      alert(`Please fix validation errors in: ${invalidFiles.join(', ')}`)
      return
    }

    setPublishing(true)
    setResult(null)

    try {
      // Set auth token
      hubApi.setAuthToken(apiKey)

      // Prepare form data
      const formData = new FormData()
      
      formData.append('manifest', files.manifest.file!)
      formData.append('manifestSig', files.manifestSig.file!)
      formData.append('persona', files.persona.file!)
      formData.append('policy', files.policy.file!)
      formData.append('tools', files.tools.file!)
      
      if (files.pack?.file) {
        formData.append('pack', files.pack.file)
      }

      // Upload
      const response = await hubApi.publishBundle(formData)

      if (response.ok) {
        setResult({
          success: true,
          message: 'Agent bundle published successfully! Evaluation is now in progress.',
          versionId: response.versionId
        })
        
        // Reset form
        setFiles({
          manifest: { file: null, status: 'empty' },
          manifestSig: { file: null, status: 'empty' },
          persona: { file: null, status: 'empty' },
          policy: { file: null, status: 'empty' },
          tools: { file: null, status: 'empty' },
          pack: { file: null, status: 'empty' },
        })
        setApiKey('')
      } else {
        setResult({
          success: false,
          message: response.reason || 'Publication failed'
        })
      }

    } catch (error) {
      setResult({
        success: false,
        message: error instanceof Error ? error.message : 'Publication failed'
      })
    } finally {
      setPublishing(false)
      hubApi.clearAuthToken()
    }
  }

  const FileUploadField = ({ 
    label, 
    key, 
    required = true, 
    description 
  }: { 
    label: string
    key: keyof UploadFiles
    required?: boolean
    description?: string 
  }) => {
    const upload = files[key]
    
    return (
      <div className="space-y-2">
        <label className="block text-sm font-medium">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
        
        <div className="border-2 border-dashed border-border rounded-lg p-4 hover:border-primary/50 transition-colors">
          <input
            type="file"
            onChange={(e) => handleFileChange(key, e.target.files?.[0] || null)}
            className="hidden"
            id={`file-${key}`}
            accept={
              key === 'manifest' ? '.yml,.yaml' :
              key === 'manifestSig' ? '.sig' :
              ['persona', 'policy', 'tools'].includes(key) ? '.json' :
              key === 'pack' ? '.sqlite,.db' :
              '*'
            }
          />
          <label 
            htmlFor={`file-${key}`}
            className="flex flex-col items-center gap-2 cursor-pointer"
          >
            <Upload className="w-6 h-6 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">
              {upload.file ? upload.file.name : `Choose ${label.toLowerCase()}`}
            </span>
          </label>
        </div>

        {/* Status Indicator */}
        {upload.status !== 'empty' && (
          <div className={`flex items-center gap-2 text-sm ${
            upload.status === 'valid' ? 'text-green-600' : 'text-red-600'
          }`}>
            {upload.status === 'valid' ? (
              <CheckCircle className="w-4 h-4" />
            ) : (
              <XCircle className="w-4 h-4" />
            )}
            {upload.status === 'valid' ? 'Valid' : upload.error || 'Invalid'}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl" data-testid="publish-page">
      <div className="text-center mb-8" data-testid="hero-section">
        <h1 className="text-3xl font-bold mb-4" data-testid="page-title">Publish Agent</h1>
        <p className="text-lg text-muted-foreground">
          Share your AI agent with the community. All bundles are cryptographically verified and evaluated.
        </p>
      </div>

      {/* Authentication */}
      <div className="border border-border rounded-lg p-6 mb-8" data-testid="auth-section">
        <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
          <Key className="w-5 h-5" />
          Authentication
        </h2>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">
              API Key <span className="text-red-500">*</span>
            </label>
            <input
              type="password"
              placeholder="hub_..."
              className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              data-testid="api-key-input"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Generate an API key in your account settings. Must have "publish" permissions.
            </p>
          </div>
        </div>
      </div>

      {/* File Upload */}
      <div className="border border-border rounded-lg p-6 mb-8" data-testid="upload-section">
        <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
          <FileText className="w-5 h-5" />
          Bundle Files
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FileUploadField
            label="Manifest YAML"
            key="manifest"
            description="Agent metadata, compatibility, and file hashes"
          />
          <FileUploadField
            label="Manifest Signature"
            key="manifestSig"
            description="Ed25519 signature of the manifest file"
          />
          <FileUploadField
            label="Persona JSON"
            key="persona"
            description="Agent personality and behavior configuration"
          />
          <FileUploadField
            label="Policy JSON"
            key="policy"
            description="Safety policies and operational constraints"
          />
          <FileUploadField
            label="Tools JSON"
            key="tools"
            description="Available tools and their configurations"
          />
          <FileUploadField
            label="Knowledge Pack"
            key="pack"
            required={false}
            description="SQLite database with agent-specific knowledge (optional)"
          />
        </div>
      </div>

      {/* Security Notice */}
      <div className="border border-yellow-200 bg-yellow-50 rounded-lg p-4 mb-8">
        <div className="flex items-start gap-2">
          <Shield className="w-5 h-5 text-yellow-600 mt-0.5" />
          <div>
            <h3 className="font-medium text-yellow-800">Security Verification</h3>
            <p className="text-sm text-yellow-700 mt-1">
              Your bundle will undergo cryptographic verification and automated evaluation. 
              Only signed bundles from verified maintainers will be published. 
              The evaluation process may take several minutes.
            </p>
          </div>
        </div>
      </div>

      {/* Publish Button */}
      <div className="flex justify-center">
        <button
          onClick={handlePublish}
          disabled={publishing}
          className="flex items-center gap-2 px-8 py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          data-testid="publish-btn"
        >
          {publishing ? (
            <>
              <Clock className="w-5 h-5 animate-spin" />
              Publishing...
            </>
          ) : (
            <>
              <Upload className="w-5 h-5" />
              Publish Agent
            </>
          )}
        </button>
      </div>

      {/* Result */}
      {result && (
        <div className={`mt-8 border rounded-lg p-4 ${
          result.success ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'
        }`}>
          <div className="flex items-start gap-2">
            {result.success ? (
              <CheckCircle className="w-5 h-5 text-green-600 mt-0.5" />
            ) : (
              <XCircle className="w-5 h-5 text-red-600 mt-0.5" />
            )}
            <div>
              <h3 className={`font-medium ${
                result.success ? 'text-green-800' : 'text-red-800'
              }`}>
                {result.success ? 'Success!' : 'Publication Failed'}
              </h3>
              <p className={`text-sm mt-1 ${
                result.success ? 'text-green-700' : 'text-red-700'
              }`}>
                {result.message}
              </p>
              {result.versionId && (
                <p className="text-xs text-green-600 mt-2 font-mono">
                  Version ID: {result.versionId}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Help */}
      <div className="mt-12 text-center">
        <h3 className="text-lg font-medium mb-4">Need Help?</h3>
        <div className="space-y-2 text-sm text-muted-foreground">
          <p>
            <a href="/docs/publishing" className="text-primary hover:underline">
              Read the publishing guide
            </a> for detailed instructions on creating bundles.
          </p>
          <p>
            Use the <a href="/cli" className="text-primary hover:underline">hub-cli</a> tool 
            to sign your manifests and validate bundles locally.
          </p>
          <p>
            Questions? <a href="https://github.com/nobull/agent-hub/issues" className="text-primary hover:underline">
              Ask on GitHub
            </a>
          </p>
        </div>
      </div>
    </div>
  )
}