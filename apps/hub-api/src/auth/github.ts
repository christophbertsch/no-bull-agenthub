import axios from 'axios'
import { env } from '../env'

export interface GitHubUser {
  id: number
  login: string
  email: string
  name: string
  avatar_url: string
}

export interface GitHubOrg {
  id: number
  login: string
}

/**
 * Exchange GitHub code for access token
 */
export async function exchangeCodeForToken(code: string): Promise<string> {
  const response = await axios.post('https://github.com/login/oauth/access_token', {
    client_id: env.GITHUB_CLIENT_ID,
    client_secret: env.GITHUB_CLIENT_SECRET,
    code,
  }, {
    headers: {
      'Accept': 'application/json',
    },
  })

  const { access_token, error } = response.data
  
  if (error) {
    throw new Error(`GitHub OAuth error: ${error}`)
  }
  
  return access_token
}

/**
 * Get GitHub user information
 */
export async function getGitHubUser(accessToken: string): Promise<GitHubUser> {
  const response = await axios.get('https://api.github.com/user', {
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Accept': 'application/vnd.github.v3+json',
    },
  })

  return response.data
}

/**
 * Get user's email addresses (including private)
 */
export async function getGitHubUserEmails(accessToken: string): Promise<string[]> {
  const response = await axios.get('https://api.github.com/user/emails', {
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Accept': 'application/vnd.github.v3+json',
    },
  })

  return response.data
    .filter((email: any) => email.primary && email.verified)
    .map((email: any) => email.email)
}

/**
 * Get user's organization memberships
 */
export async function getGitHubUserOrgs(accessToken: string): Promise<GitHubOrg[]> {
  const response = await axios.get('https://api.github.com/user/orgs', {
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Accept': 'application/vnd.github.v3+json',
    },
  })

  return response.data
}

/**
 * Check if user is member of specific organization
 */
export async function isOrgMember(
  accessToken: string,
  orgName: string
): Promise<boolean> {
  try {
    await axios.get(`https://api.github.com/orgs/${orgName}/members`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Accept': 'application/vnd.github.v3+json',
      },
    })
    return true
  } catch (error: any) {
    if (error.response?.status === 404 || error.response?.status === 401) {
      return false
    }
    throw error
  }
}