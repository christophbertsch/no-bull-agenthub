import chalk from 'chalk'
import ora from 'ora'
import { loadPublicKey, verifyManifest } from '../crypto'

interface VerifyOptions {
  key?: string
  keyHex?: string
}

export async function verifyCommand(
  manifestPath: string,
  signaturePath: string,
  options: VerifyOptions
) {
  const spinner = ora('Verifying signature...').start()
  
  try {
    // Validate inputs
    if (!options.key && !options.keyHex) {
      throw new Error('Public key is required (use --key or --key-hex)')
    }

    // Load public key
    const publicKey = options.keyHex 
      ? options.keyHex 
      : await loadPublicKey(options.key!)

    // Verify the signature
    const isValid = await verifyManifest(manifestPath, signaturePath, publicKey)
    
    if (isValid) {
      spinner.succeed(chalk.green('Signature is valid'))
      console.log(`📝 Manifest: ${chalk.cyan(manifestPath)}`)
      console.log(`✍️  Signature: ${chalk.cyan(signaturePath)}`)
      console.log(`✅ Verification: ${chalk.green('PASSED')}`)
    } else {
      spinner.fail(chalk.red('Signature is invalid'))
      console.log(`📝 Manifest: ${chalk.cyan(manifestPath)}`)
      console.log(`✍️  Signature: ${chalk.cyan(signaturePath)}`)
      console.log(`❌ Verification: ${chalk.red('FAILED')}`)
      process.exit(1)
    }
    
  } catch (error) {
    spinner.fail(chalk.red('Failed to verify signature'))
    console.error(chalk.red(error instanceof Error ? error.message : String(error)))
    process.exit(1)
  }
}