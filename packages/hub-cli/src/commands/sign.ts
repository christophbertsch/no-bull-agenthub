import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import chalk from 'chalk'
import ora from 'ora'
import { loadPrivateKey, signManifest } from '../crypto'

interface SignOptions {
  key?: string
  keyHex?: string
  output?: string
}

export async function signCommand(manifestPath: string, options: SignOptions) {
  const spinner = ora('Signing manifest...').start()
  
  try {
    // Validate inputs
    if (!options.key && !options.keyHex) {
      throw new Error('Private key is required (use --key or --key-hex)')
    }

    // Load private key
    const privateKey = options.keyHex 
      ? options.keyHex 
      : await loadPrivateKey(options.key!)

    // Determine output path
    const outputPath = options.output || manifestPath.replace(/\.ya?ml$/, '.sig')
    
    // Sign the manifest
    const signature = await signManifest(manifestPath, privateKey, outputPath)
    
    spinner.succeed(chalk.green('Manifest signed successfully'))
    
    console.log(`📝 Manifest: ${chalk.cyan(manifestPath)}`)
    console.log(`✍️  Signature: ${chalk.cyan(outputPath)}`)
    console.log(`🔑 Signature (hex): ${chalk.gray(signature)}`)
    
  } catch (error) {
    spinner.fail(chalk.red('Failed to sign manifest'))
    console.error(chalk.red(error instanceof Error ? error.message : String(error)))
    process.exit(1)
  }
}