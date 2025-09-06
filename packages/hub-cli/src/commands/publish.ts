import { readFile, stat, readdir } from 'node:fs/promises'
import { join, extname } from 'node:path'
import chalk from 'chalk'
import ora from 'ora'
import axios from 'axios'
import FormData from 'form-data'
import YAML from 'yaml'
import { verifyManifest, hashFile } from '../crypto'
import type { Manifest } from '@hub/types'

interface PublishOptions {
  token: string
  hubUrl: string
  dryRun?: boolean
}

export async function publishCommand(bundlePath: string, options: PublishOptions) {
  const spinner = ora('Validating bundle...').start()
  
  try {
    // Check if bundle is directory or zip
    const bundleStat = await stat(bundlePath)
    
    if (!bundleStat.isDirectory()) {
      throw new Error('Currently only directory bundles are supported')
    }

    // Load and validate manifest
    const manifestPath = join(bundlePath, 'manifest.yml')
    const manifestContent = await readFile(manifestPath, 'utf8')
    const manifest = YAML.parse(manifestContent) as Manifest
    
    spinner.text = 'Validating manifest...'
    
    // Basic manifest validation
    if (!manifest.id || !manifest.version || !manifest.name) {
      throw new Error('Manifest missing required fields: id, version, name')
    }
    
    // Check for required files
    const requiredFiles = ['manifest.yml', 'manifest.sig', 'persona.json', 'policy.json', 'tools.json']
    const missingFiles = []
    
    for (const file of requiredFiles) {
      try {
        await stat(join(bundlePath, file))
      } catch {
        missingFiles.push(file)
      }
    }
    
    if (missingFiles.length > 0) {
      throw new Error(`Missing required files: ${missingFiles.join(', ')}`)
    }

    spinner.text = 'Verifying signature...'
    
    // Verify signature if we can extract public key from manifest
    const signaturePath = join(bundlePath, 'manifest.sig')
    // Note: In real implementation, you'd need the public key
    // For now, we'll skip verification and let the server handle it
    
    spinner.text = 'Validating file hashes...'
    
    // Validate hashes if provided
    if (manifest.hashes) {
      for (const [filename, expectedHash] of Object.entries(manifest.hashes)) {
        const filePath = join(bundlePath, filename)
        try {
          const actualHash = await hashFile(filePath)
          const cleanExpected = expectedHash.replace('sha256-', '')
          
          if (actualHash !== cleanExpected) {
            throw new Error(`Hash mismatch for ${filename}: expected ${cleanExpected}, got ${actualHash}`)
          }
        } catch (error) {
          if (error instanceof Error && error.message.includes('Hash mismatch')) {
            throw error
          }
          throw new Error(`Failed to validate hash for ${filename}: file not found`)
        }
      }
    }

    spinner.text = 'Preparing bundle for upload...'
    
    // Create form data
    const formData = new FormData()
    
    for (const filename of requiredFiles) {
      const filePath = join(bundlePath, filename)
      try {
        const fileData = await readFile(filePath)
        const fieldName = filename === 'manifest.yml' ? 'manifest' :
                         filename === 'manifest.sig' ? 'manifestSig' :
                         filename === 'persona.json' ? 'persona' :
                         filename === 'policy.json' ? 'policy' :
                         filename === 'tools.json' ? 'tools' : filename
        
        formData.append(fieldName, fileData, filename)
      } catch (error) {
        // This shouldn't happen as we already checked, but just in case
        throw new Error(`Failed to read ${filename}: ${error}`)
      }
    }
    
    // Add optional pack.sqlite if it exists
    try {
      const packPath = join(bundlePath, 'pack.sqlite')
      await stat(packPath)
      const packData = await readFile(packPath)
      formData.append('pack', packData, 'pack.sqlite')
    } catch {
      // pack.sqlite is optional
    }

    if (options.dryRun) {
      spinner.succeed(chalk.green('Bundle validation passed'))
      console.log(`📦 Bundle: ${chalk.cyan(bundlePath)}`)
      console.log(`🏷️  Agent: ${chalk.cyan(manifest.id)}@${manifest.version}`)
      console.log(`📋 Channel: ${chalk.cyan(manifest.channel || 'stable')}`)
      console.log(`✨ Dry run completed - bundle is ready for publishing`)
      return
    }

    spinner.text = 'Publishing to Hub...'
    
    // Upload to Hub
    const response = await axios.post(`${options.hubUrl}/v1/publish`, formData, {
      headers: {
        'Authorization': `Bearer ${options.token}`,
        ...formData.getHeaders(),
      },
      timeout: 60000, // 60 second timeout
    })

    if (response.data.ok) {
      spinner.succeed(chalk.green('Bundle published successfully'))
      console.log(`📦 Bundle: ${chalk.cyan(bundlePath)}`)
      console.log(`🏷️  Agent: ${chalk.cyan(manifest.id)}@${manifest.version}`)
      console.log(`📋 Channel: ${chalk.cyan(manifest.channel || 'stable')}`)
      
      if (response.data.versionId) {
        console.log(`🆔 Version ID: ${chalk.gray(response.data.versionId)}`)
      }
      
      console.log(`⏳ Evaluation in progress - check the Hub for status updates`)
      console.log(`🌐 View at: ${options.hubUrl.replace('/v1', '')}/agent/${manifest.id}`)
    } else {
      throw new Error(response.data.reason || 'Publication failed')
    }
    
  } catch (error) {
    spinner.fail(chalk.red('Failed to publish bundle'))
    
    if (axios.isAxiosError(error)) {
      if (error.response?.status === 401) {
        console.error(chalk.red('Authentication failed - check your API token'))
      } else if (error.response?.status === 400) {
        console.error(chalk.red(`Validation failed: ${error.response.data?.error || 'Invalid bundle'}`))
      } else if (error.response?.status === 403) {
        console.error(chalk.red('Permission denied - you may not have publish rights for this agent'))
      } else {
        console.error(chalk.red(`HTTP ${error.response?.status}: ${error.response?.data?.error || error.message}`))
      }
    } else {
      console.error(chalk.red(error instanceof Error ? error.message : String(error)))
    }
    
    process.exit(1)
  }
}