#!/usr/bin/env node
/**
 * Test Runner Server
 * Standalone test runner that can test any project
 */

const express = require('express');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const WebSocket = require('ws');
const http = require('http');
const { exec } = require('child_process');

const app = express();
const server = http.createServer(app);
const PORT = 9324;
const wss = new WebSocket.Server({ server });

app.use(express.json());
app.use(express.static(__dirname));

wss.on('connection', (socket) => {
  socket.on('message', (message) => {
    try {
      const data = JSON.parse(message.toString());
      if (!data || !data.type) {
        return;
      }
      // Relay reporter updates (step tracker) to all clients
      if (['steps-loaded', 'step-complete', 'test-complete', 'log'].includes(data.type)) {
        broadcast(data);
      }
    } catch (err) {
      console.error('[WS] Failed to handle incoming message:', err.message);
    }
  });
});

let currentTestProcess = null;
let currentBackendProcess = null;
let runIdCounter = 1;
let testProjectPath = null;
let startupCommand = null;
let testReportsPath = path.join(__dirname, 'testreports');

// Load configuration
const configPath = path.join(__dirname, 'config.json');
function loadConfig() {
  if (fs.existsSync(configPath)) {
    try {
      const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      testProjectPath = config.testProjectPath || null;
      startupCommand = config.startupCommand || null;
      runIdCounter = config.lastRunId || 1;
      testReportsPath = config.testReportsPath || path.join(__dirname, 'testreports');
    } catch (e) {
      console.error('Failed to load config:', e);
    }
  }
}

function saveConfig() {
  const config = {
    testProjectPath,
    startupCommand,
    lastRunId: runIdCounter,
    testReportsPath
  };
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
}

loadConfig();

function getNextRunId() {
  runIdCounter++;
  saveConfig();
  return runIdCounter;
}

// Broadcast to all connected clients
function broadcast(data) {
  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(data));
    }
  });
}

// Detect if a path is in WSL
function isWslPath(path) {
  if (!path) return false;
  const normalizedPath = path.replace(/\\/g, '/');
  return normalizedPath.startsWith('/home/') || 
         normalizedPath.startsWith('/mnt/') ||
         normalizedPath.includes('/wsl/');
}

// Detect if running on Windows
function isWindows() {
  return process.platform === 'win32';
}

// Detect if running in WSL
function isWsl() {
  return process.platform === 'linux' && 
         (process.env.WSL_DISTRO_NAME || process.env.WSLENV);
}

function sanitizeInputPath(input) {
  if (!input || typeof input !== 'string') return input;
  return input.trim().replace(/^["']+|["']+$/g, '');
}

function convertWindowsDriveToWsl(inputPath) {
  if (!inputPath) return inputPath;
  const match = inputPath.match(/^([A-Za-z]):[\\/](.*)$/);
  if (!match) return inputPath;
  const drive = match[1].toLowerCase();
  const rest = match[2].replace(/\\/g, '/');
  return `/mnt/${drive}/${rest}`;
}

function convertUncWslToWsl(inputPath) {
  if (!inputPath) return inputPath;
  // Handle both \\wsl$\Distro\path and \\wsl.localhost\Distro\path
  const uncPattern = /^\\\\wsl(?:\.localhost)?\\[^\\]+\\?/i;
  if (!uncPattern.test(inputPath)) return inputPath;
  const withoutPrefix = inputPath.replace(/^\\\\wsl(?:\.localhost)?\\[^\\]+/, '');
  const normalized = withoutPrefix.replace(/\\/g, '/');
  if (!normalized.startsWith('/')) {
    return '/' + normalized;
  }
  return normalized;
}

function convertWslPathToWindows(inputPath) {
  if (!inputPath) return inputPath;
  if (inputPath.startsWith('/mnt/')) {
    const match = inputPath.match(/^\/mnt\/([a-z])\/(.*)$/i);
    if (!match) return inputPath;
    const drive = match[1].toUpperCase();
    const rest = match[2].replace(/\//g, '\\');
    return `${drive}:\\${rest}`;
  }
  if (inputPath.startsWith('/home/')) {
    const distro = process.env.WSL_DISTRO_NAME || 'Ubuntu';
    return `\\\\wsl.localhost\\${distro}${inputPath.replace(/\//g, '\\')}`;
  }
  return inputPath;
}

function normalizeDirectoryInput(rawDirectory) {
  const directory = sanitizeInputPath(rawDirectory);
  if (!directory) {
    return { resolved: null, display: rawDirectory, converted: false };
  }

  const runningOnWindows = isWindows();
  const runningInWsl = isWsl();
  let resolved = directory;
  let converted = false;
  let conversionNote = null;

  if (runningInWsl) {
    if (/^[A-Za-z]:[\\/]/.test(resolved)) {
      const before = resolved;
      resolved = convertWindowsDriveToWsl(resolved);
      converted = true;
      conversionNote = `Converted Windows path "${before}" to WSL path "${resolved}"`;
    } else if (resolved.startsWith('\\\\wsl')) {
      const before = resolved;
      resolved = convertUncWslToWsl(resolved);
      converted = true;
      conversionNote = `Converted UNC path "${before}" to WSL path "${resolved}"`;
    }
  } else if (runningOnWindows) {
    if (resolved.startsWith('/mnt/') || resolved.startsWith('/home/')) {
      const before = resolved;
      resolved = convertWslPathToWindows(resolved);
      converted = true;
      conversionNote = `Converted WSL path "${before}" to Windows path "${resolved}"`;
    }
  }

  // Normalize slashes for current platform
  if (runningOnWindows) {
    resolved = resolved.replace(/\//g, path.sep);
  } else {
    resolved = resolved.replace(/\\/g, '/');
  }

  return { resolved, display: directory, converted, conversionNote };
}

// Adapt command for WSL if needed
function adaptCommandForWsl(command, projectPath) {
  if (!command) return command;
  
  const isProjectInWsl = isWslPath(projectPath);
  const runningInWsl = isWsl();
  const runningOnWindows = isWindows();
  
  // If running on Windows but project is in WSL, wrap command in wsl
  if (runningOnWindows && isProjectInWsl) {
    // Convert Windows path to WSL path if needed
    let wslPath = projectPath;
    if (projectPath.match(/^[A-Z]:/)) {
      // Convert C:\Users\... to /mnt/c/Users/...
      const drive = projectPath[0].toLowerCase();
      wslPath = `/mnt/${drive}${projectPath.substring(2).replace(/\\/g, '/')}`;
    } else if (projectPath.startsWith('\\wsl$\\')) {
      // Convert \\wsl$\Ubuntu\home\... to /home/...
      wslPath = projectPath.replace(/\\wsl\$\\[^\\]+\\/, '/').replace(/\\/g, '/');
    }
    
    // Wrap command in wsl bash
    return `wsl bash -c "cd '${wslPath}' && ${command}"`;
  }
  
  // If running in WSL but project path is Windows-style, convert it
  if (runningInWsl && projectPath && projectPath.match(/^[A-Z]:/)) {
    const drive = projectPath[0].toLowerCase();
    const wslPath = `/mnt/${drive}${projectPath.substring(2).replace(/\\/g, '/')}`;
    return `cd '${wslPath}' && ${command}`;
  }
  
  return command;
}

// Start backend server
function startBackend(command) {
  return new Promise((resolve, reject) => {
    if (!command) {
      resolve(null);
      return;
    }
    
    // Adapt command for WSL if needed
    const adaptedCommand = adaptCommandForWsl(command, testProjectPath);
    
    broadcast({ type: 'log', level: 'info', message: `Starting backend: ${adaptedCommand}` });
    if (adaptedCommand !== command) {
      broadcast({ type: 'log', level: 'info', message: `(Adapted from: ${command})` });
    }
    
    // Parse command
    const parts = adaptedCommand.trim().split(/\s+/);
    const cmd = parts[0];
    const args = parts.slice(1);
    
    const backendProcess = spawn(cmd, args, {
      cwd: testProjectPath || process.cwd(),
      shell: true,
      stdio: 'pipe'
    });
    
    currentBackendProcess = backendProcess;
    
    backendProcess.stdout.on('data', (data) => {
      const text = data.toString();
      broadcast({ type: 'log', level: 'info', message: `[BACKEND] ${text}` });
    });
    
    backendProcess.stderr.on('data', (data) => {
      const text = data.toString();
      broadcast({ type: 'log', level: 'error', message: `[BACKEND] ${text}` });
    });
    
    backendProcess.on('error', (error) => {
      broadcast({ type: 'log', level: 'error', message: `[BACKEND] Failed to start: ${error.message}` });
      reject(error);
    });
    
    // Wait a bit for backend to start
    setTimeout(() => {
      broadcast({ type: 'log', level: 'success', message: '[BACKEND] Backend process started' });
      resolve(backendProcess);
    }, 2000);
  });
}

// Stop backend
function stopBackend() {
  if (currentBackendProcess) {
    currentBackendProcess.kill();
    currentBackendProcess = null;
    broadcast({ type: 'log', level: 'info', message: '[BACKEND] Backend stopped' });
  }
}

// Get test files from selected directory
app.post('/api/set-test-directory', (req, res) => {
  const { directory } = req.body;
  const normalized = normalizeDirectoryInput(directory);
  
  if (!normalized.resolved) {
    return res.status(400).json({ error: 'Directory not provided' });
  }

  if (!fs.existsSync(normalized.resolved)) {
    const detail = normalized.resolved !== directory 
      ? ` (resolved to ${normalized.resolved})`
      : '';
    return res.status(400).json({ error: `Directory does not exist${detail}` });
  }
  
  testProjectPath = normalized.resolved;
  saveConfig();

  if (normalized.conversionNote) {
    broadcast({ type: 'log', level: 'info', message: normalized.conversionNote });
  }
  
  // Find test files
  const testFiles = [];
  try {
    function findTestFiles(dir, depth = 0) {
      if (depth > 5) return; // Limit recursion depth
      
      const files = fs.readdirSync(dir);
      for (const file of files) {
        const fullPath = path.join(dir, file);
        const stat = fs.statSync(fullPath);
        
        if (stat.isDirectory() && !file.startsWith('.') && file !== 'node_modules') {
          findTestFiles(fullPath, depth + 1);
        } else if (file.endsWith('.spec.ts') || file.endsWith('.spec.js')) {
          const relativePath = path.relative(testProjectPath, fullPath);
          testFiles.push({
            id: relativePath.replace(/[^a-zA-Z0-9]/g, '-'),
            name: file.replace('.spec.ts', '').replace('.spec.js', '').replace(/-/g, ' '),
            file: relativePath,
            fullPath: fullPath
          });
        }
      }
    }
    
    findTestFiles(testProjectPath);
    broadcast({ type: 'tests-loaded', tests: testFiles });
    res.json({ 
      success: true, 
      tests: testFiles, 
      directory: normalized.display,
      resolvedDirectory: normalized.resolved
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Set startup command
app.post('/api/set-startup-command', (req, res) => {
  const { command } = req.body;
  startupCommand = command || null;
  saveConfig();
  res.json({ success: true, command: startupCommand });
});

// Set test reports path
app.post('/api/set-reports-path', (req, res) => {
  const { reportsPath } = req.body;
  
  if (!reportsPath || !reportsPath.trim()) {
    testReportsPath = path.join(__dirname, 'testreports');
  } else {
    const resolvedPath = path.resolve(reportsPath.trim());
    // Ensure directory exists
    if (!fs.existsSync(resolvedPath)) {
      try {
        fs.mkdirSync(resolvedPath, { recursive: true });
      } catch (e) {
        return res.status(400).json({ error: `Cannot create directory: ${e.message}` });
      }
    }
    testReportsPath = resolvedPath;
  }
  
  saveConfig();
  res.json({ success: true, reportsPath: testReportsPath });
});

// Get current config
app.get('/api/config', (req, res) => {
  res.json({
    testProjectPath,
    startupCommand,
    testReportsPath,
    runId: runIdCounter,
    isWsl: isWsl(),
    isWindows: isWindows(),
    platform: process.platform,
    projectInWsl: isWslPath(testProjectPath)
  });
});

// Execute Playwright test
app.post('/api/run-test', async (req, res) => {
  const { testFile, speed, runId } = req.body;
  
  if (!testProjectPath) {
    return res.status(400).json({ error: 'No test directory selected' });
  }
  
  if (currentTestProcess) {
    return res.status(400).json({ error: 'Test already running' });
  }
  
  const runIdToUse = runId || getNextRunId();
  const slowMo = Math.max(100, 6000 - (speed * 500)); // Convert speed (1-10) to slowMo (5500-500ms)
  
  // Create test report directory
  const testName = path.basename(testFile, path.extname(testFile));
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
  const reportDir = path.join(testReportsPath, `${testName}-${timestamp}-run${runIdToUse}`);
  
  if (!fs.existsSync(reportDir)) {
    fs.mkdirSync(reportDir, { recursive: true });
  }
  
  broadcast({ type: 'test-start', runId: runIdToUse, testFile, reportDir });
  
  // Start backend if command is provided
  if (startupCommand) {
    try {
      await startBackend(startupCommand);
    } catch (error) {
      broadcast({ type: 'log', level: 'warning', message: `Backend startup failed, continuing anyway: ${error.message}` });
    }
  }
  
  const fullTestPath = path.isAbsolute(testFile) ? testFile : path.join(testProjectPath, testFile);
  
  if (!fs.existsSync(fullTestPath)) {
    return res.status(400).json({ error: `Test file not found: ${fullTestPath}` });
  }
  
  // Find playwright config
  let playwrightConfig = '';
  let configPath = path.join(testProjectPath, 'playwright.config.ts');
  if (!fs.existsSync(configPath)) {
    configPath = path.join(testProjectPath, 'playwright.config.js');
  }
  if (fs.existsSync(configPath)) {
    playwrightConfig = `--config=${configPath}`;
  }
  
  const testProcess = spawn('npx', [
    'playwright',
    'test',
    fullTestPath,
    '--reporter=list',
    '--headed',
    playwrightConfig
  ].filter(Boolean), {
    cwd: testProjectPath,
    env: { 
      ...process.env, 
      PLAYWRIGHT_HEADED: '1', 
      TEST_RUN_ID: runIdToUse.toString(),
      // Add slowMo via environment or config
    },
    shell: true
  });
  
  currentTestProcess = testProcess;
  
  let output = '';
  let errorOutput = '';
  let stepNumber = 0;
  
  // Create log files
  const logFile = path.join(reportDir, 'test.log');
  const errorLogFile = path.join(reportDir, 'test-error.log');
  const logStream = fs.createWriteStream(logFile);
  const errorLogStream = fs.createWriteStream(errorLogFile);
  
  testProcess.stdout.on('data', (data) => {
    const text = data.toString();
    output += text;
    logStream.write(text);
    
    // Try to extract step information from console logs
    const stepMatch = text.match(/Step (\d+):/i);
    if (stepMatch) {
      stepNumber = parseInt(stepMatch[1]);
      broadcast({ type: 'step-running', runId: runIdToUse, stepNumber });
    }
    
    broadcast({ type: 'log', level: 'info', message: text });
  });
  
  testProcess.stderr.on('data', (data) => {
    const text = data.toString();
    output += text;
    errorOutput += text;
    errorLogStream.write(text);
    broadcast({ type: 'log', level: 'error', message: text });
  });
  
  testProcess.on('close', (code) => {
    currentTestProcess = null;
    const success = code === 0;
    
    // Close log streams
    logStream.end();
    errorLogStream.end();
    
    // Save test summary
    const summary = {
      runId: runIdToUse,
      testFile,
      success,
      exitCode: code,
      timestamp: new Date().toISOString(),
      reportDir,
      outputLength: output.length,
      errorLength: errorOutput.length
    };
    
    fs.writeFileSync(
      path.join(reportDir, 'summary.json'),
      JSON.stringify(summary, null, 2)
    );
    
    broadcast({ 
      type: 'test-end', 
      runId: runIdToUse, 
      success, 
      code,
      reportDir 
    });
    
    // Stop backend after test
    if (currentBackendProcess) {
      setTimeout(() => stopBackend(), 5000); // Keep backend running for 5 seconds after test
    }
    
    res.json({ 
      success, 
      runId: runIdToUse, 
      output,
      reportDir,
      summary 
    });
  });
  
  testProcess.on('error', (error) => {
    currentTestProcess = null;
    broadcast({ type: 'error', message: error.message });
    res.status(500).json({ error: error.message });
  });
});

// Stop current test
app.post('/api/stop-test', (req, res) => {
  if (currentTestProcess) {
    currentTestProcess.kill();
    currentTestProcess = null;
    stopBackend();
    broadcast({ type: 'test-stopped' });
    res.json({ success: true });
  } else {
    res.json({ success: false, message: 'No test running' });
  }
});

// Get next run ID
app.get('/api/run-id', (req, res) => {
  res.json({ runId: getNextRunId() });
});

server.listen(PORT, () => {
  console.log(`Test Runner Server running on http://localhost:${PORT}`);
  console.log(`WebSocket server running on ws://localhost:${PORT}`);
  console.log(`Open test runner UI: http://localhost:${PORT}/index.html`);
  
  // Auto-open browser
  const url = `http://localhost:${PORT}/index.html`;
  setTimeout(() => {
    if (process.platform === 'win32') {
      exec(`start ${url}`);
    } else if (process.platform === 'darwin') {
      exec(`open ${url}`);
    } else {
      exec(`xdg-open ${url}`);
    }
  }, 1000);
});

// Cleanup on exit
process.on('SIGINT', () => {
  if (currentTestProcess) {
    currentTestProcess.kill();
  }
  stopBackend();
  process.exit(0);
});

process.on('SIGTERM', () => {
  if (currentTestProcess) {
    currentTestProcess.kill();
  }
  stopBackend();
  process.exit(0);
});

