#!/usr/bin/env node

import { Command } from 'commander'
import chalk from 'chalk'
import { writeFileSync } from 'fs'
import {
  ConversationStore,
  MemoryStore,
  ProjectStore,
  initializeDatabase,
} from '@context-bridge/storage'
import { searchConversations, searchMessages, searchMemories, reindex } from '@context-bridge/search'
import { safeResolve, PathTraversalError } from '@context-bridge/core'

const program = new Command()

program
  .name('context-bridge')
  .description('Context Bridge - Personal AI context hub CLI')
  .version('0.1.0')

// ==================== Import Command ====================

program
  .command('import')
  .description('Import conversations from a file')
  .argument('<file>', 'Path to the file to import')
  .option('-p, --platform <platform>', 'Platform override (chatgpt, claude, gemini, codex)')
  .action(async (file: string, options: { platform?: string }) => {
    initializeDatabase()

    console.log(chalk.blue('Starting import...'))
    if (options.platform) {
      console.log(chalk.gray(`Platform: ${options.platform}`))
    }

    try {
      // Validate file path for safety
      const importBaseDir = process.env.CONTEXT_BRIDGE_DATA_DIR || './data'
      let safePath: string
      try {
        safePath = safeResolve(importBaseDir, file)
      } catch (err) {
        if (err instanceof PathTraversalError) {
          console.error(chalk.red('Error: Path traversal detected - file path escapes allowed directory'))
        } else {
          console.error(chalk.red(`Error: Invalid file path - ${err instanceof Error ? err.message : String(err)}`))
        }
        process.exit(1)
      }

      console.log(chalk.gray(`File: ${safePath}`))

      // Dynamic import to avoid loading parsers at startup
      const { FileImporter } = await import('@context-bridge/parsers')
      const importer = new FileImporter()

      const conversationStore = new ConversationStore()
      const messageStore = new (await import('@context-bridge/storage')).MessageStore()

      console.log(chalk.yellow('Parsing file...'))
      const result = await importer.importFile(safePath)

      let imported = 0
      let failed = 0

      for (const nr of result.results) {
        try {
          const conv = conversationStore.create({
            platform: nr.conversation.platform,
            title: nr.conversation.title,
            summary: nr.conversation.summary,
            tags: nr.conversation.tags,
          })

          if (nr.messages.length > 0) {
            messageStore.createBatch(
              nr.messages.map((msg) => ({
                conversationId: conv.id,
                role: msg.role,
                content: msg.content,
                blocks: msg.blocks,
                attachments: msg.attachments,
              })),
            )
          }

          imported++
          console.log(chalk.green(`  Imported: ${nr.conversation.title}`))
        } catch (err) {
          failed++
          console.log(chalk.red(`  Failed: ${nr.conversation.title} - ${err}`))
        }
      }

      console.log('')
      console.log(chalk.bold('Import Summary:'))
      console.log(`  ${chalk.green('Imported:')} ${imported}`)
      if (failed > 0) {
        console.log(`  ${chalk.red('Failed:')} ${failed}`)
      }
      console.log(`  ${chalk.gray('Status:')} ${result.status}`)
    } catch (err) {
      console.error(chalk.red(`Import failed: ${err}`))
      process.exit(1)
    }
  })

// ==================== Search Command ====================

program
  .command('search')
  .description('Search across conversations, messages, and memories')
  .argument('<query>', 'Search query')
  .option('-t, --type <type>', 'Search type: conversations, messages, memories, all', 'all')
  .option('-l, --limit <n>', 'Max results', '10')
  .option('-p, --platform <platform>', 'Filter by platform')
  .action((query: string, options: { type: string; limit: string; platform?: string }) => {
    initializeDatabase()

    const limit = parseInt(options.limit, 10)
    const searchOpts = { query, limit, platform: options.platform as any }

    console.log(chalk.blue(`Searching for: "${query}"`))
    console.log('')

    if (options.type === 'all' || options.type === 'conversations') {
      const convResults = searchConversations(searchOpts)
      if (convResults.length > 0) {
        console.log(chalk.bold.underline('Conversations:'))
        for (const r of convResults) {
          console.log(`  ${chalk.green(r.item.title)} ${chalk.gray(`[${r.item.platform}]`)}`)
          if (r.item.summary) {
            console.log(`    ${chalk.gray(r.item.summary.slice(0, 100))}`)
          }
          if (r.item.tags.length > 0) {
            console.log(`    ${chalk.yellow('Tags:')} ${r.item.tags.join(', ')}`)
          }
        }
        console.log('')
      }
    }

    if (options.type === 'all' || options.type === 'messages') {
      const msgResults = searchMessages(searchOpts)
      if (msgResults.length > 0) {
        console.log(chalk.bold.underline('Messages:'))
        for (const r of msgResults) {
          const preview = r.item.content.slice(0, 120).replace(/\n/g, ' ')
          console.log(`  ${chalk.cyan(`[${r.item.role}]`)} ${preview}`)
          console.log(`    ${chalk.gray(`Conversation: ${r.item.conversationId}`)}`)
        }
        console.log('')
      }
    }

    if (options.type === 'all' || options.type === 'memories') {
      const memResults = searchMemories(searchOpts)
      if (memResults.length > 0) {
        console.log(chalk.bold.underline('Memories:'))
        for (const r of memResults) {
          console.log(`  ${chalk.magenta(`[${r.item.type}]`)} ${r.item.content.slice(0, 100)}`)
          console.log(`    ${chalk.gray(`Confidence: ${r.item.confidence}`)}`)
        }
        console.log('')
      }
    }
  })

// ==================== Project Commands ====================

const projectCmd = program
  .command('project')
  .description('Manage projects')

projectCmd
  .command('list')
  .description('List all projects')
  .option('-s, --status <status>', 'Filter by status (active, archived)')
  .action((options: { status?: string }) => {
    initializeDatabase()
    const store = new ProjectStore()

    const projects = options.status
      ? store.getByStatus(options.status as any)
      : store.getAll()

    if (projects.length === 0) {
      console.log(chalk.yellow('No projects found.'))
      return
    }

    console.log(chalk.bold.underline('Projects:'))
    console.log('')

    for (const p of projects) {
      const statusColor = p.status === 'active' ? chalk.green : chalk.gray
      console.log(`  ${chalk.bold(p.name)} ${statusColor(`[${p.status}]`)}`)
      if (p.description) {
        console.log(`    ${chalk.gray(p.description)}`)
      }
      console.log(`    ${chalk.gray(`Conversations: ${p.conversationIds.length}`)}`)
      if (p.tags.length > 0) {
        console.log(`    ${chalk.yellow('Tags:')} ${p.tags.join(', ')}`)
      }
      console.log('')
    }
  })

projectCmd
  .command('show')
  .description('Show project details')
  .argument('<id>', 'Project ID')
  .action((id: string) => {
    initializeDatabase()
    const store = new ProjectStore()
    const convStore = new ConversationStore()

    const project = store.getById(id)
    if (!project) {
      console.log(chalk.red(`Project not found: ${id}`))
      process.exit(1)
    }

    console.log(chalk.bold.underline(project.name))
    console.log('')
    if (project.description) {
      console.log(project.description)
      console.log('')
    }
    console.log(`${chalk.bold('Status:')} ${project.status}`)
    console.log(`${chalk.bold('Tags:')} ${project.tags.join(', ') || '(none)'}`)
    console.log('')
    console.log(chalk.bold('Linked Conversations:'))

    for (const cid of project.conversationIds) {
      const conv = convStore.getById(cid)
      if (conv) {
        console.log(`  - ${conv.title} ${chalk.gray(`[${conv.platform}]`)}`)
      }
    }
  })

// ==================== Memory Commands ====================

const memoryCmd = program
  .command('memory')
  .description('Manage memories')

memoryCmd
  .command('list')
  .description('List all memories')
  .option('-t, --type <type>', 'Filter by type')
  .option('-c, --min-confidence <n>', 'Minimum confidence', '0')
  .action((options: { type?: string; minConfidence: string }) => {
    initializeDatabase()
    const store = new MemoryStore()

    let memories = options.type ? store.getByType(options.type as any) : store.getAll()
    const minConf = parseFloat(options.minConfidence)
    if (minConf > 0) {
      memories = memories.filter((m) => m.confidence >= minConf)
    }

    if (memories.length === 0) {
      console.log(chalk.yellow('No memories found.'))
      return
    }

    console.log(chalk.bold.underline('Memories:'))
    console.log('')

    for (const m of memories) {
      const typeColors: Record<string, typeof chalk> = {
        preference: chalk.blue,
        skill: chalk.green,
        workflow: chalk.yellow,
        constraint: chalk.red,
        decision: chalk.magenta,
        project: chalk.cyan,
        fact: chalk.gray,
      }
      const color = typeColors[m.type] ?? chalk.white
      console.log(`  ${color(`[${m.type}]`)} ${m.content.slice(0, 100)}`)
      console.log(`    ${chalk.gray(`Confidence: ${m.confidence}`)}`)
      console.log('')
    }
  })

memoryCmd
  .command('export')
  .description('Export memories to JSON')
  .option('-o, --output <file>', 'Output file (default: stdout)')
  .option('-t, --type <type>', 'Filter by type')
  .action((options: { output?: string; type?: string }) => {
    initializeDatabase()
    const store = new MemoryStore()

    const memories = options.type ? store.getByType(options.type as any) : store.getAll()
    const json = JSON.stringify(memories, null, 2)

    if (options.output) {
      writeFileSync(options.output, json, 'utf-8')
      console.log(chalk.green(`Exported ${memories.length} memories to ${options.output}`))
    } else {
      console.log(json)
    }
  })

// ==================== Serve Command ====================

program
  .command('serve')
  .description('Start the API server')
  .option('-p, --port <port>', 'Port number', '3000')
  .action(async (options: { port: string }) => {
    const port = parseInt(options.port, 10)
    console.log(chalk.blue(`Starting Context Bridge server on port ${port}...`))

    try {
      // Dynamic import to load server module
      await import('@context-bridge/server')
      console.log(chalk.green(`Server running at http://localhost:${port}`))
    } catch (err) {
      console.error(chalk.red(`Failed to start server: ${err}`))
      process.exit(1)
    }
  })

// ==================== Reindex Command ====================

program
  .command('reindex')
  .description('Rebuild the full-text search index')
  .action(() => {
    initializeDatabase()

    console.log(chalk.blue('Rebuilding search index...'))
    const result = reindex()

    console.log(chalk.green('Index rebuilt:'))
    console.log(`  Conversations: ${result.conversations}`)
    console.log(`  Messages: ${result.messages}`)
    console.log(`  Memories: ${result.memories}`)
  })

// ==================== Parse ====================

program.parse()
