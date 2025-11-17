# Coaxial Test Runner

Standalone test runner application for running Playwright tests on any project.

**Cross-platform**: Works on Windows, Linux, and macOS!

**WSL Support**: Automatically detects and adapts commands when testing WSL projects from Windows or vice versa.

## Quick Start

```bash
# Install
npm install

# Start
npm start

# Or use platform-specific scripts
./start.sh        # Linux/macOS/WSL
.\start.ps1        # Windows PowerShell
```

## Features

- Browse and select test directories
- Configure startup commands for your application backend
- Real-time test execution with step-by-step tracking
- Adjustable execution speed (1x-10x)
- Automatic backend startup before tests
- WebSocket-based real-time updates
- Persistent configuration
- **Test results and logs saved in organized folders**
- **Configurable test reports location** (can save in project folder)

## Installation

### Linux/macOS/WSL:

```bash
cd ~/Desktop/coaxial-testrunner
./install.sh
```

Or manually:

```bash
npm install
```

### Windows:

Open PowerShell in the test runner folder and run:

```powershell
.\install.ps1
```

Or manually:

```powershell
npm install
```

## Location Notes

- **WSL Users**: The test runner is in `/home/petter/Desktop/coaxial-testrunner` (WSL filesystem)
- **Windows Users**: You can access it via `\\wsl$\Ubuntu\home\petter\Desktop\coaxial-testrunner` or copy it to `C:\Users\Petter\Desktop\coaxial-testrunner`
- **Cross-platform testing**: The test runner can test projects in WSL from Windows, or vice versa, as long as paths are accessible

## Usage

### Start the Test Runner

**Linux/macOS/WSL:**
```bash
./start.sh
```

**Windows:**
```powershell
.\start.ps1
```

**Or (all platforms):**
```bash
npm start
```

The start script will:
- Check and install dependencies if needed
- Clear port 9324 if it's in use
- Create the testreports directory
- Start the server and open the browser automatically

### Stop the Test Runner

**Linux/macOS/WSL:**
```bash
./stop.sh
```

**Windows:**
```powershell
.\stop.ps1
```

This will stop all server processes and free up port 9324.

## Cross-Platform Testing

### Testing WSL Projects from Windows

If you're running the test runner on Windows but want to test projects in WSL:

1. **Access WSL paths from Windows**: Use `\\wsl$\Ubuntu\home\petter\project` format
2. **Or use WSL paths directly**: The test runner can execute commands in WSL if you configure the startup command appropriately
3. **Example startup command**: `wsl bash -c "cd /home/petter/project && npm run dev"`

### Testing Windows Projects from WSL

If you're running the test runner in WSL but want to test Windows projects:

1. **Access Windows paths from WSL**: Use `/mnt/c/Users/Petter/project` format
2. **Startup commands**: Use Windows commands directly or via `cmd.exe`

### Recommended Setup

- **WSL users**: Keep the test runner in WSL and test WSL projects (simplest)
- **Windows users**: Keep the test runner on Windows and test Windows projects
- **Mixed**: Use the appropriate path format for cross-platform access

### Automatic WSL Adaptation

The test runner automatically detects:
- If you're running on Windows but testing a WSL project
- If you're running in WSL but testing a Windows project
- Automatically wraps commands with `wsl` or converts paths as needed

**Example**: If you're on Windows and set startup command to `npm run dev` for a WSL project, it automatically becomes:
```bash
wsl bash -c "cd /home/petter/project && npm run dev"
```

No manual configuration needed!

## Configuration

1. **Test Directory**: Select or enter the folder containing your test files (`.spec.ts` or `.spec.js`)

2. **Startup Command**: Enter the command to start your backend (e.g., `npm run dev` or `python -m uvicorn apps.api.main:app`)

3. **Test Reports Path**: 
   - Leave empty to use the default `testreports` folder in the test runner directory
   - Or browse/enter a path to save reports in your project folder (e.g., `/path/to/project/test-results`)

## Test Results

Test results are saved in organized folders with the following structure:

```
testreports/
  (or your custom reports path)
    test-name-2024-11-17T10-30-45-run1/
      test.log              # Full test output
      test-error.log        # Error output
      summary.json          # Test summary metadata
      html-report/          # Playwright HTML report
```

Each test run creates a new folder with:
- Timestamp
- Run ID
- Test name

## Running Tests

1. Select a test directory
2. Choose a test from the dropdown
3. Adjust speed if needed (1x = slowest, 10x = fastest)
4. Click "Play All" to run the test
5. View real-time progress and logs
6. Check the test reports folder for detailed results

## Configuration File

Configuration is automatically saved to `config.json` in the test runner directory:

```json
{
  "testProjectPath": "/path/to/project",
  "startupCommand": "npm run dev",
  "testReportsPath": "/path/to/project/test-results",
  "lastRunId": 5
}
```
