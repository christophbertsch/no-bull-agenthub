'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import { ArrowLeft, Download, Star, Clock, Zap, Users, Calendar, Shield, Gauge } from 'lucide-react'
import { hubApi } from '@/lib/api'
import type { AgentDetail, EvalReport } from '@hub/types'

export default function AgentDetailPage() {
  const params = useParams()
  const agentId = params.id as string
  
  const [agent, setAgent] = useState<AgentDetail | null>(null)
  const [selectedVersion, setSelectedVersion] = useState('')
  const [evalReport, setEvalReport] = useState<EvalReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [reportLoading, setReportLoading] = useState(false)

  useEffect(() => {
    if (agentId) {
      loadAgent()
    }
  }, [agentId])

  useEffect(() => {
    if (agent && !selectedVersion && agent.versions.length > 0) {
      setSelectedVersion(agent.versions[0].version)
    }
  }, [agent, selectedVersion])

  useEffect(() => {
    if (selectedVersion) {
      loadEvalReport()
    }
  }, [selectedVersion])

  const loadAgent = async () => {
    try {
      setLoading(true)
      const agentData = await hubApi.getAgent(agentId)
      setAgent(agentData)
    } catch (error) {
      console.error('Failed to load agent:', error)
    } finally {
      setLoading(false)
    }
  }

  const loadEvalReport = async () => {
    if (!selectedVersion) return
    
    try {
      setReportLoading(true)
      const report = await hubApi.getEvalReport(agentId, selectedVersion)
      setEvalReport(report)
    } catch (error) {
      console.error('Failed to load eval report:', error)
      setEvalReport(null)
    } finally {
      setReportLoading(false)
    }
  }

  const handleDownload = async () => {
    if (!selectedVersion) return
    
    try {
      const blob = await hubApi.downloadBundle(agentId, selectedVersion)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${agentId}-${selectedVersion}.zip`
      link.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error('Download failed:', error)
      alert('Download failed. Please try again.')
    }
  }

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="animate-pulse">
          <div className="h-8 bg-muted rounded w-1/3 mb-8"></div>
          <div className="h-12 bg-muted rounded w-2/3 mb-4"></div>
          <div className="h-4 bg-muted rounded w-full mb-8"></div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              <div className="h-64 bg-muted rounded"></div>
            </div>
            <div className="space-y-4">
              <div className="h-32 bg-muted rounded"></div>
              <div className="h-48 bg-muted rounded"></div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (!agent) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="text-center py-12">
          <h1 className="text-2xl font-bold mb-4">Agent Not Found</h1>
          <p className="text-muted-foreground mb-6">The requested agent could not be found.</p>
          <a href="/" className="text-primary hover:underline">← Back to Gallery</a>
        </div>
      </div>
    )
  }

  const currentVersion = agent.versions.find(v => v.version === selectedVersion) || agent.versions[0]

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <button 
          onClick={() => window.history.back()}
          className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          {/* Agent Info */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold mb-4">{agent.name}</h1>
            <p className="text-lg text-muted-foreground mb-6">{agent.summary}</p>
            
            {/* Tags */}
            <div className="flex flex-wrap gap-2 mb-6">
              {agent.tags.map((tag) => (
                <span key={tag} className="px-3 py-1 bg-secondary text-secondary-foreground rounded-full text-sm">
                  {tag}
                </span>
              ))}
            </div>

            {/* Maintainers */}
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Users className="w-4 h-4" />
              <span>Maintained by</span>
              {agent.maintainers.map((maintainer, index) => (
                <span key={maintainer.handle}>
                  {index > 0 && ', '}
                  <a href={`https://github.com/${maintainer.handle}`} className="text-primary hover:underline">
                    {maintainer.name || maintainer.handle}
                  </a>
                </span>
              ))}
            </div>
          </div>

          {/* Evaluation Report */}
          {currentVersion && (
            <div className="border border-border rounded-lg p-6">
              <h2 className="text-xl font-semibold mb-4">Quality Assessment</h2>
              
              {reportLoading ? (
                <div className="animate-pulse space-y-4">
                  <div className="h-4 bg-muted rounded w-full"></div>
                  <div className="h-4 bg-muted rounded w-3/4"></div>
                  <div className="h-4 bg-muted rounded w-1/2"></div>
                </div>
              ) : evalReport ? (
                <div className="space-y-6">
                  {/* Overall Score */}
                  <div className="grid grid-cols-3 gap-4">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-green-600">
                        {Math.round(evalReport.qualityScore * 100)}%
                      </div>
                      <div className="text-sm text-muted-foreground">Quality Score</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-blue-600">
                        {evalReport.latencyP50}ms
                      </div>
                      <div className="text-sm text-muted-foreground">Avg Latency</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-purple-600">
                        {Math.round(evalReport.tokenEfficiency * 100)}%
                      </div>
                      <div className="text-sm text-muted-foreground">Token Efficiency</div>
                    </div>
                  </div>

                  {/* Task Results */}
                  <div>
                    <h3 className="font-medium mb-3">Evaluation Tasks</h3>
                    <div className="space-y-2">
                      {evalReport.details.tasks.map((task, index) => (
                        <div key={index} className="flex items-center justify-between py-2 px-3 bg-muted/50 rounded">
                          <span className="text-sm font-medium">{task.name}</span>
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-muted-foreground">
                              Evidence: {Math.round(task.evidence * 100)}%
                            </span>
                            <span className={`px-2 py-1 text-xs rounded ${
                              task.pass ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                            }`}>
                              {task.pass ? 'PASS' : 'FAIL'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <Shield className="w-8 h-8 mx-auto mb-2" />
                  <p>No evaluation report available for this version</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Download */}
          <div className="border border-border rounded-lg p-6">
            <h3 className="font-semibold mb-4">Install Agent</h3>
            
            {/* Version Selector */}
            <div className="mb-4">
              <label className="block text-sm font-medium mb-2">Version</label>
              <select
                className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring"
                value={selectedVersion}
                onChange={(e) => setSelectedVersion(e.target.value)}
              >
                {agent.versions.map((version) => (
                  <option key={version.version} value={version.version}>
                    v{version.version} ({version.channel})
                  </option>
                ))}
              </select>
            </div>

            {/* Status Badges */}
            {currentVersion && (
              <div className="space-y-2 mb-4">
                <div className={`flex items-center gap-2 text-sm ${
                  currentVersion.evalStatus === 'pass' ? 'text-green-600' :
                  currentVersion.evalStatus === 'fail' ? 'text-red-600' :
                  'text-yellow-600'
                }`}>
                  <Shield className="w-4 h-4" />
                  {currentVersion.evalStatus === 'pass' ? 'Verified Safe' :
                   currentVersion.evalStatus === 'fail' ? 'Failed Verification' :
                   'Pending Verification'}
                </div>
                
                {currentVersion.qualityScore && (
                  <div className="flex items-center gap-2 text-sm text-green-600">
                    <Star className="w-4 h-4" />
                    High Quality ({Math.round(currentVersion.qualityScore * 100)}%)
                  </div>
                )}
                
                {currentVersion.latencyP50 && currentVersion.latencyP50 < 1000 && (
                  <div className="flex items-center gap-2 text-sm text-blue-600">
                    <Clock className="w-4 h-4" />
                    Fast Response ({currentVersion.latencyP50}ms)
                  </div>
                )}
                
                {currentVersion.tokenEff && currentVersion.tokenEff > 0.8 && (
                  <div className="flex items-center gap-2 text-sm text-purple-600">
                    <Zap className="w-4 h-4" />
                    Efficient ({Math.round(currentVersion.tokenEff * 100)}%)
                  </div>
                )}
              </div>
            )}

            <button
              onClick={handleDownload}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
            >
              <Download className="w-4 h-4" />
              Download Bundle
            </button>
          </div>

          {/* Version History */}
          <div className="border border-border rounded-lg p-6">
            <h3 className="font-semibold mb-4">Version History</h3>
            <div className="space-y-3">
              {agent.versions.slice(0, 5).map((version) => (
                <div key={version.version} className="flex items-center justify-between">
                  <div>
                    <div className="font-medium text-sm">v{version.version}</div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(version.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-1 text-xs rounded ${
                      version.channel === 'stable' ? 'bg-green-100 text-green-800' :
                      version.channel === 'candidate' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {version.channel}
                    </span>
                    <span className={`w-2 h-2 rounded-full ${
                      version.evalStatus === 'pass' ? 'bg-green-500' :
                      version.evalStatus === 'fail' ? 'bg-red-500' :
                      'bg-yellow-500'
                    }`} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Agent Stats */}
          <div className="border border-border rounded-lg p-6">
            <h3 className="font-semibold mb-4">Statistics</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">First Release</span>
                <span>{new Date(agent.createdAt).toLocaleDateString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Last Updated</span>
                <span>{new Date(agent.updatedAt).toLocaleDateString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total Versions</span>
                <span>{agent.versions.length}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}