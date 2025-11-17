#!/bin/bash
# Stop script for Coaxial Test Runner

echo "🧪 Coaxial Test Runner - Stopping..."
echo "===================================="
echo ""

# Find and kill processes on port 9324
if lsof -ti:9324 > /dev/null 2>&1; then
    echo "Stopping server on port 9324..."
    lsof -ti:9324 | xargs kill -9 2>/dev/null || true
    sleep 1
    
    # Verify it's stopped
    if lsof -ti:9324 > /dev/null 2>&1; then
        echo "⚠️  Some processes may still be running. Trying force kill..."
        lsof -ti:9324 | xargs kill -9 2>/dev/null || true
        sleep 1
    fi
    
    if ! lsof -ti:9324 > /dev/null 2>&1; then
        echo "✅ Server stopped successfully"
    else
        echo "⚠️  Warning: Port 9324 may still be in use"
    fi
else
    echo "ℹ️  No server found running on port 9324"
fi

# Also kill any node processes running server.cjs
if pgrep -f "server.cjs" > /dev/null; then
    echo "Stopping server processes..."
    pkill -f "server.cjs" 2>/dev/null || true
    sleep 1
    echo "✅ All server processes stopped"
fi

echo ""
echo "Done!"

