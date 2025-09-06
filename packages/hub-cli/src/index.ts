#!/usr/bin/env node

import { program } from 'commander'
import chalk from 'chalk'
import { signCommand } from './commands/sign'
import { verifyCommand } from './commands/verify'
import { publishCommand } from './commands/publish'
import { packCommand } from './commands/pack'
import { keysCommand } from './commands/keys'

program
  .name('hub')
  .description('Agent Hub CLI - Tools for signing and publishing AI agents')
  .version('0.1.0')

// Sign command
program
  .command('sign')
  .description('Sign a manifest file with Ed25519 private key')
  .argument('<manifest>', 'Path to manifest.yml file')
  .option('-k, --key <path>', 'Path to private key file')
  .option('--key-hex <hex>', 'Private key as hex string')
  .option('-o, --output <path>', 'Output path for signature file')
  .action(signCommand)

// Verify command
program
  .command('verify')
  .description('Verify a signed manifest')
  .argument('<manifest>', 'Path to manifest.yml file')
  .argument('<signature>', 'Path to manifest.sig file')
  .option('-k, --key <path>', 'Path to public key file')
  .option('--key-hex <hex>', 'Public key as hex string')
  .action(verifyCommand)

// Pack command
program
  .command('pack')
  .description('Create a signed bundle from agent files')
  .argument('<directory>', 'Directory containing agent files')
  .option('-o, --output <path>', 'Output bundle path')
  .option('-k, --key <path>', 'Path to private key file')
  .option('--key-hex <hex>', 'Private key as hex string')
  .action(packCommand)

// Publish command  
program
  .command('publish')
  .description('Publish an agent bundle to the Hub')
  .argument('<bundle>', 'Path to bundle directory or zip file')
  .requiredOption('-t, --token <token>', 'API token for authentication')
  .option('--hub-url <url>', 'Hub API URL', 'https://hub.nobull.ai')
  .option('--dry-run', 'Validate bundle without publishing')
  .action(publishCommand)

// Keys command
program
  .command('keys')
  .description('Generate and manage Ed25519 key pairs')
  .option('--generate', 'Generate a new key pair')
  .option('--public-key <path>', 'Extract public key from private key file')
  .option('-o, --output <path>', 'Output directory for generated keys')
  .action(keysCommand)

// Global error handler
program.configureHelp({
  sortSubcommands: true,
})

program.on('command:*', (operands) => {
  console.error(chalk.red(`Unknown command: ${operands[0]}`))
  console.log(`Run ${chalk.cyan('hub --help')} to see available commands.`)
  process.exit(1)
})

// Parse CLI arguments
program.parse(process.argv)

// Show help if no command provided
if (!process.argv.slice(2).length) {
  program.outputHelp()
}