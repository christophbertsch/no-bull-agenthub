import { writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import chalk from 'chalk'
import ora from 'ora'
import inquirer from 'inquirer'
import { generateKeyPair, loadPrivateKey, getPublicKey } from '../crypto'

interface KeysOptions {
  generate?: boolean
  publicKey?: string
  output?: string
}

export async function keysCommand(options: KeysOptions) {
  if (options.generate) {
    await generateKeys(options.output)
  } else if (options.publicKey) {
    await extractPublicKey(options.publicKey, options.output)
  } else {
    // Interactive mode
    const action = await inquirer.prompt([
      {
        type: 'list',
        name: 'action',
        message: 'What would you like to do?',
        choices: [
          { name: 'Generate new key pair', value: 'generate' },
          { name: 'Extract public key from private key', value: 'extract' },
        ],
      },
    ])

    if (action.action === 'generate') {
      await generateKeys(options.output)
    } else {
      const { privateKeyPath } = await inquirer.prompt([
        {
          type: 'input',
          name: 'privateKeyPath',
          message: 'Path to private key file:',
          validate: (input) => input.trim().length > 0 || 'Please enter a valid path',
        },
      ])
      await extractPublicKey(privateKeyPath, options.output)
    }
  }
}

async function generateKeys(outputDir?: string) {
  const spinner = ora('Generating key pair...').start()
  
  try {
    const keyPair = generateKeyPair()
    
    // Determine output directory
    const baseDir = outputDir || process.cwd()
    
    // Create directory if it doesn't exist
    try {
      await mkdir(baseDir, { recursive: true })
    } catch {
      // Directory probably already exists
    }
    
    const privateKeyPath = join(baseDir, 'private.key')
    const publicKeyPath = join(baseDir, 'public.key')
    
    // Write key files
    await writeFile(privateKeyPath, keyPair.privateKey)
    await writeFile(publicKeyPath, keyPair.publicKey)
    
    spinner.succeed(chalk.green('Key pair generated successfully'))
    
    console.log(`🔐 Private key: ${chalk.cyan(privateKeyPath)}`)
    console.log(`🔑 Public key: ${chalk.cyan(publicKeyPath)}`)
    console.log(`⚠️  Keep your private key secure and never share it!`)
    console.log(`📋 Public key (hex): ${chalk.gray(keyPair.publicKey)}`)
    
    // Show next steps
    console.log(`\n${chalk.bold('Next steps:')}`)
    console.log(`1. Register your public key in Agent Hub account settings`)
    console.log(`2. Use the private key to sign your manifests:`)
    console.log(`   ${chalk.cyan(`hub sign manifest.yml --key ${privateKeyPath}`)}`)
    
  } catch (error) {
    spinner.fail(chalk.red('Failed to generate key pair'))
    console.error(chalk.red(error instanceof Error ? error.message : String(error)))
    process.exit(1)
  }
}

async function extractPublicKey(privateKeyPath: string, outputDir?: string) {
  const spinner = ora('Extracting public key...').start()
  
  try {
    // Load private key
    const privateKey = await loadPrivateKey(privateKeyPath)
    
    // Generate public key
    const publicKey = getPublicKey(privateKey)
    
    // Determine output path
    const baseDir = outputDir || process.cwd()
    const publicKeyPath = join(baseDir, 'public.key')
    
    // Create directory if needed
    try {
      await mkdir(baseDir, { recursive: true })
    } catch {
      // Directory probably already exists
    }
    
    // Write public key
    await writeFile(publicKeyPath, publicKey)
    
    spinner.succeed(chalk.green('Public key extracted successfully'))
    
    console.log(`🔐 Private key: ${chalk.cyan(privateKeyPath)}`)
    console.log(`🔑 Public key: ${chalk.cyan(publicKeyPath)}`)
    console.log(`📋 Public key (hex): ${chalk.gray(publicKey)}`)
    
  } catch (error) {
    spinner.fail(chalk.red('Failed to extract public key'))
    console.error(chalk.red(error instanceof Error ? error.message : String(error)))
    process.exit(1)
  }
}