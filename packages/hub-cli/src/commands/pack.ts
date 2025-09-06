import { readFile, writeFile, stat, readdir } from 'node:fs/promises'
import { join, resolve, extname } from 'node:path'
import chalk from 'chalk'
import ora from 'ora'
import YAML from 'yaml'
import archiver from 'archiver'
import { createWriteStream } from 'node:fs'
import { loadPrivateKey, signManifest, createIntegrityHash } from '../crypto'

interface PackOptions {
  output?: string
  key?: string
  keyHex?: string
}

export async function packCommand(directory: string, options: PackOptions) {
  const spinner = ora('Packing bundle...').start()
  
  try {
    const resolvedDir = resolve(directory)
    
    // Check if directory exists
    const dirStat = await stat(resolvedDir)
    if (!dirStat.isDirectory()) {
      throw new Error(`${directory} is not a directory`)
    }

    spinner.text = 'Validating bundle structure...'
    
    // Check for required files
    const requiredFiles = ['manifest.yml', 'persona.json', 'policy.json', 'tools.json']
    const missingFiles = []
    
    for (const file of requiredFiles) {
      try {
        await stat(join(resolvedDir, file))
      } catch {
        missingFiles.push(file)
      }
    }
    
    if (missingFiles.length > 0) {
      throw new Error(`Missing required files: ${missingFiles.join(', ')}`)
    }

    spinner.text = 'Loading manifest...'
    
    // Load and validate manifest
    const manifestPath = join(resolvedDir, 'manifest.yml')
    const manifestContent = await readFile(manifestPath, 'utf8')
    let manifest: any
    
    try {
      manifest = YAML.parse(manifestContent)
    } catch (error) {
      throw new Error(`Invalid YAML in manifest: ${error}`)
    }
    
    if (!manifest.id || !manifest.version || !manifest.name) {
      throw new Error('Manifest missing required fields: id, version, name')
    }

    spinner.text = 'Calculating file hashes...'
    
    // Calculate hashes for all relevant files
    const files = await readdir(resolvedDir)
    const hashableFiles = files.filter(file => 
      !file.startsWith('.') && 
      file !== 'manifest.sig' && 
      ['.json', '.sqlite', '.db'].includes(extname(file))
    )
    
    const hashes: Record<string, string> = {}
    for (const file of hashableFiles) {
      const filePath = join(resolvedDir, file)
      const fileStat = await stat(filePath)
      if (fileStat.isFile()) {
        hashes[file] = await createIntegrityHash(filePath)
      }
    }
    
    // Update manifest with hashes
    manifest.hashes = hashes
    const updatedManifest = YAML.stringify(manifest)
    await writeFile(manifestPath, updatedManifest)

    spinner.text = 'Signing manifest...'
    
    // Sign manifest if private key provided
    if (options.key || options.keyHex) {
      const privateKey = options.keyHex 
        ? options.keyHex 
        : await loadPrivateKey(options.key!)
      
      const signaturePath = join(resolvedDir, 'manifest.sig')
      await signManifest(manifestPath, privateKey, signaturePath)
      
      console.log(`✍️  Manifest signed: ${chalk.cyan(signaturePath)}`)
    } else {
      console.log(`⚠️  No private key provided - manifest not signed`)
      console.log(`   Use --key or --key-hex to sign the manifest`)
    }

    // Determine output path
    const outputPath = options.output || `${manifest.id}-${manifest.version}.zip`
    const resolvedOutputPath = resolve(outputPath)

    spinner.text = 'Creating bundle archive...'
    
    // Create ZIP archive
    await createBundleZip(resolvedDir, resolvedOutputPath, files.filter(f => !f.startsWith('.')))
    
    spinner.succeed(chalk.green('Bundle packed successfully'))
    
    console.log(`📦 Bundle: ${chalk.cyan(resolvedOutputPath)}`)
    console.log(`🏷️  Agent: ${chalk.cyan(manifest.id)}@${manifest.version}`)
    console.log(`📋 Files: ${files.length} files`)
    
    // Show contents
    console.log(`\n${chalk.bold('Bundle contents:')}`)
    for (const file of files.filter(f => !f.startsWith('.'))) {
      const filePath = join(resolvedDir, file)
      const fileStat = await stat(filePath)
      const size = fileStat.isFile() ? `(${(fileStat.size / 1024).toFixed(1)}KB)` : '(dir)'
      console.log(`  ${file} ${chalk.gray(size)}`)
    }
    
    console.log(`\n${chalk.bold('Next steps:')}`)
    console.log(`1. Test your bundle: ${chalk.cyan(`hub publish ${resolvedOutputPath} --dry-run --token YOUR_TOKEN`)}`)
    console.log(`2. Publish to Hub: ${chalk.cyan(`hub publish ${resolvedOutputPath} --token YOUR_TOKEN`)}`)
    
  } catch (error) {
    spinner.fail(chalk.red('Failed to pack bundle'))
    console.error(chalk.red(error instanceof Error ? error.message : String(error)))
    process.exit(1)
  }
}

async function createBundleZip(sourceDir: string, outputPath: string, files: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const output = createWriteStream(outputPath)
    const archive = archiver('zip', { zlib: { level: 9 } })
    
    output.on('close', () => {
      resolve()
    })
    
    archive.on('error', (err) => {
      reject(err)
    })
    
    archive.pipe(output)
    
    // Add files to archive
    for (const file of files) {
      const filePath = join(sourceDir, file)
      archive.file(filePath, { name: file })
    }
    
    archive.finalize()
  })
}