#!/usr/bin/env node

/**
 * Chainscope CLI
 *
 * One-command interface for converting traces, generating summaries,
 * and serving the local web UI on port 4321.
 *
 * Usage:
 *   chainscope summary trace.json          # prints Markdown report
 *   chainscope convert trace.json          # normalizes and outputs JSON
 *   chainscope serve trace.json            # starts Next.js on :4321 (preloads trace)
 */

import fs from 'fs/promises';
import path from 'path';
import { Command } from 'commander';
import { parseTrace } from './lib/parser';
import { generateSummary } from './lib/analyzer';
import type { Trace } from './lib/parser';

const program = new Command();

program
  .name('chainscope')
  .description('Local web UI to visualize, search and step through LLM agent execution traces')
  .version('0.1.0');

program
  .command('summary')
  .description('Generate a rich Markdown analytics report for a trace file')
  .argument('<trace>', 'Path to trace JSON file')
  .option('-o, --output <file>', 'Write report to a file instead of stdout')
  .action(async (tracePath: string, options: { output?: string }) => {
    try {
      const raw = await fs.readFile(tracePath, 'utf-8');
      const trace = parseTrace(JSON.parse(raw));
      const report = generateSummary(trace);

      if (options.output) {
        await fs.writeFile(options.output, report.markdown);
        console.log(`✅ Report written to ${options.output}`);
      } else {
        console.log(report.markdown);
      }
    } catch (err: any) {
      console.error('❌', err.message);
      if (err.message.includes('parseTrace')) {
        console.error('\nMake sure the file contains valid LangChain/CrewAI/AutoGen JSON.');
      }
      process.exit(1);
    }
  });

program
  .command('convert')
  .description('Normalize a raw trace into Chainscope canonical format')
  .argument('<file>', 'Input trace file')
  .option('--format <fmt>', 'Output format (json)', 'json')
  .action(async (filePath: string, options: { format: string }) => {
    try {
      const raw = await fs.readFile(filePath, 'utf-8');
      const trace = parseTrace(JSON.parse(raw));

      if (options.format === 'json') {
        console.log(JSON.stringify(trace, null, 2));
      } else {
        console.error(`Unsupported format: ${options.format}`);
        process.exit(1);
      }
    } catch (err: any) {
      console.error('❌', err.message);
      process.exit(1);
    }
  });

program
  .command('serve')
  .description('Start the Chainscope web UI (optionally pre-load a trace)')
  .argument('[trace]', 'Optional trace JSON to preload into public/current-trace.json')
  .option('-p, --port <port>', 'Port to listen on', '4321')
  .action(async (tracePath?: string, options: { port: string } = { port: '4321' }) => {
    console.log('\n\x1b[35m%s\x1b[0m', 'CHAINSCOPE');
    console.log('\x1b[2mLocal LLM Agent Trace Visualizer\x1b[0m\n');

    let preloaded = false;

    if (tracePath) {
      try {
        const raw = await fs.readFile(tracePath, 'utf-8');
        const trace: Trace = parseTrace(JSON.parse(raw));

        // Write to a location the UI can discover (public folder)
        const publicDir = path.resolve(process.cwd(), 'public');
        await fs.mkdir(publicDir, { recursive: true });

        const targetPath = path.join(publicDir, 'current-trace.json');
        await fs.writeFile(targetPath, JSON.stringify(trace, null, 2));

        console.log(`✅ Preloaded trace → ${targetPath}`);
        console.log('   (In a future version the UI will auto-load this file)');
        preloaded = true;
      } catch (err: any) {
        console.warn('⚠️ Could not preload trace:', err.message);
        console.warn('   You can still load it manually in the UI.');
      }
    }

    console.log(`\n🌐 Starting server on http://localhost:${options.port}`);
    console.log('   Use LOAD DEMO or LOAD TRACE.JSON in the browser.\n');

    // In production (global install) we prefer the standalone build.
    // For local development we fall back to npm run dev.
    const isInstalled = __dirname.includes('node_modules');
    const startCmd = isInstalled
      ? ['node', [path.join(__dirname, '../../.next/standalone/server.js')]]
      : ['npm', ['run', 'dev']];

    try {
      const { spawn } = await import('child_process');
      const child = spawn(startCmd[0], startCmd[1], {
        stdio: 'inherit',
        shell: true,
        env: {
          ...process.env,
          PORT: options.port,
          // Tell Next.js we are running from CLI
          CHAINSCOPE_CLI: '1',
        },
      });

      child.on('error', (err) => {
        console.error('Failed to start server:', err.message);
        process.exit(1);
      });

      // Graceful shutdown
      process.on('SIGINT', () => {
        console.log('\n\nShutting down Chainscope...');
        child.kill();
        process.exit(0);
      });
    } catch (err: any) {
      console.error('Failed to launch server:', err.message);
      console.error('\nTry running "npm run build" first, then "chainscope serve".');
      process.exit(1);
    }
  });

program.parse();
