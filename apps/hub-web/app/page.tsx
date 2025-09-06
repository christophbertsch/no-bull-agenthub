'use client'

import { useState, useEffect } from 'react'
import { Search, Filter, Download, Star, Clock, Zap } from 'lucide-react'
import { hubApi } from '@/lib/api'
import type { AgentSummary } from '@hub/types'

export default function GalleryPage() {
  const [agents, setAgents] = useState<AgentSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedChannel, setSelectedChannel] = useState<'stable' | 'candidate' | 'nightly'>('stable')
  const [selectedTag, setSelectedTag] = useState('')

  useEffect(() => {
    loadAgents()
  }, [searchQuery, selectedChannel, selectedTag])

  const loadAgents = async () => {
    try {
      setLoading(true)
      const response = await hubApi.listAgents({
        q: searchQuery || undefined,
        channel: selectedChannel,
        tag: selectedTag || undefined,
        limit: 50,
      })
      setAgents(response.agents)
    } catch (error) {
      console.error('Failed to load agents:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleDownload = async (agent: AgentSummary) => {
    try {
      const blob = await hubApi.downloadBundle(agent.id, agent.latestVersion)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${agent.id}-${agent.latestVersion}.zip`
      link.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error('Download failed:', error)
      alert('Download failed. Please try again.')
    }
  }

  // Get all unique tags from agents
  const allTags = Array.from(new Set(agents.flatMap(agent => agent.tags)))

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Hero Section */}
      <div className="text-center mb-12" data-testid="hero-section">
        <h1 className="text-4xl font-bold mb-4" data-testid="page-title">Agent Gallery</h1>
        <p className="text-xl text-muted-foreground mb-8">
          Discover AI agents built by the community. Install, evaluate, and contribute.
        </p>
        
        {/* Search and Filters */}
        <div className="flex flex-col sm:flex-row gap-4 max-w-2xl mx-auto">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <input
              type="text"
              placeholder="Search agents..."
              className="w-full pl-10 pr-4 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              data-testid="search-input"
            />
          </div>
          
          <select
            className="px-4 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring"
            value={selectedChannel}
            onChange={(e) => setSelectedChannel(e.target.value as any)}
            data-testid="channel-filter"
          >
            <option value="stable">Stable</option>
            <option value="candidate">Candidate</option>
            <option value="nightly">Nightly</option>
          </select>
          
          <select
            className="px-4 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring"
            value={selectedTag}
            onChange={(e) => setSelectedTag(e.target.value)}
            data-testid="tag-filter"
          >
            <option value="">All Tags</option>
            {allTags.map(tag => (
              <option key={tag} value={tag}>{tag}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Agent Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="border border-border rounded-lg p-6 animate-pulse">
              <div className="h-4 bg-muted rounded w-3/4 mb-2"></div>
              <div className="h-3 bg-muted rounded w-full mb-4"></div>
              <div className="space-y-2 mb-4">
                <div className="h-2 bg-muted rounded w-1/2"></div>
                <div className="h-2 bg-muted rounded w-2/3"></div>
              </div>
              <div className="h-8 bg-muted rounded w-24"></div>
            </div>
          ))}
        </div>
      ) : agents.length === 0 ? (
        <div className="text-center py-12" data-testid="empty-state">
          <div className="text-muted-foreground text-lg">No agents found</div>
          <p className="text-sm text-muted-foreground mt-2">
            Try adjusting your search or filter criteria
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="agent-grid">
          {agents.map((agent) => (
            <div key={agent.id} className="border border-border rounded-lg p-6 hover:shadow-lg transition-shadow" data-testid={`agent-card-${agent.id}`}>
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="font-semibold text-lg mb-1">
                    <a href={`/agent/${agent.id}`} className="hover:text-primary" data-testid={`agent-link-${agent.id}`}>
                      {agent.name}
                    </a>
                  </h3>
                  <p className="text-sm text-muted-foreground">{agent.summary}</p>
                </div>
                <span className={`px-2 py-1 text-xs rounded-full ${
                  agent.channel === 'stable' ? 'bg-green-100 text-green-800' :
                  agent.channel === 'candidate' ? 'bg-yellow-100 text-yellow-800' :
                  'bg-red-100 text-red-800'
                }`}>
                  {agent.channel}
                </span>
              </div>

              {/* Tags */}
              <div className="flex flex-wrap gap-1 mb-4">
                {agent.tags.slice(0, 3).map((tag) => (
                  <span key={tag} className="px-2 py-1 bg-secondary text-secondary-foreground text-xs rounded">
                    {tag}
                  </span>
                ))}
                {agent.tags.length > 3 && (
                  <span className="px-2 py-1 bg-secondary text-secondary-foreground text-xs rounded">
                    +{agent.tags.length - 3}
                  </span>
                )}
              </div>

              {/* Badges */}
              {agent.badges && agent.badges.length > 0 && (
                <div className="flex items-center gap-2 mb-4">
                  {agent.badges.includes('verified') && (
                    <div className="flex items-center gap-1 text-green-600">
                      <Star className="w-3 h-3 fill-current" />
                      <span className="text-xs">Verified</span>
                    </div>
                  )}
                  {agent.badges.includes('fast') && (
                    <div className="flex items-center gap-1 text-blue-600">
                      <Clock className="w-3 h-3" />
                      <span className="text-xs">Fast</span>
                    </div>
                  )}
                  {agent.badges.includes('efficient') && (
                    <div className="flex items-center gap-1 text-purple-600">
                      <Zap className="w-3 h-3" />
                      <span className="text-xs">Efficient</span>
                    </div>
                  )}
                </div>
              )}

              {/* Quality Score */}
              {agent.qualityScore && (
                <div className="mb-4">
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="text-muted-foreground">Quality Score</span>
                    <span className="font-medium">{Math.round(agent.qualityScore * 100)}%</span>
                  </div>
                  <div className="w-full bg-secondary rounded-full h-2">
                    <div 
                      className="bg-primary h-2 rounded-full transition-all duration-300"
                      style={{ width: `${agent.qualityScore * 100}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">
                  v{agent.latestVersion}
                </span>
                <button
                  onClick={() => handleDownload(agent)}
                  className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
                  data-testid={`download-btn-${agent.id}`}
                >
                  <Download className="w-4 h-4" />
                  Install
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}