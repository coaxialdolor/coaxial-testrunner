#!/bin/bash
# Start script for Coaxial Test Runner

cd "$(dirname "$0")"

echo "🧪 Coaxial Test Runner - Starting..."
echo "===================================="
echo ""

# Check if dependencies are installed
if [ ! -d "node_modules" ]; then
    echo "⚠️  Dependencies not found. Running install..."
    ./install.sh
    if [ $? -ne 0 ]; then
        echo "❌ Installation failed. Cannot start."
        exit 1
    fi
fi

# Clear port 9324 if needed
echo "Checking port 9324..."
if lsof -ti:9324 > /dev/null 2>&1; then
    echo "⚠️  Port 9324 is in use. Clearing..."
    lsof -ti:9324 | xargs kill -9 2>/dev/null || true
    sleep 1
    echo "✓ Port cleared"
else
    echo "✓ Port 9324 is available"
fi

# Create testreports directory if it doesn't exist
if [ ! -d "testreports" ]; then
    mkdir -p testreports
    echo "✓ Created testreports directory"
fi

echo ""
echo "Starting server..."
echo "Server will be available at http://localhost:9324"
echo "Browser will open automatically..."
echo ""
echo "Press Ctrl+C to stop the server"
echo ""

# Start the server
node server.cjs
