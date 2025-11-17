#!/bin/bash
# Install script for Coaxial Test Runner

set -e

cd "$(dirname "$0")"

echo "🧪 Coaxial Test Runner - Installation"
echo "======================================"
echo ""

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js first."
    exit 1
fi

NODE_VERSION=$(node -v)
echo "✓ Node.js found: $NODE_VERSION"

# Check npm
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed. Please install npm first."
    exit 1
fi

NPM_VERSION=$(npm -v)
echo "✓ npm found: $NPM_VERSION"

# Create testreports directory
if [ ! -d "testreports" ]; then
    mkdir -p testreports
    echo "✓ Created testreports directory"
else
    echo "✓ testreports directory already exists"
fi

# Install dependencies
echo ""
echo "Installing dependencies..."
npm install

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Installation completed successfully!"
    echo ""
    echo "To start the test runner, run:"
    echo "  ./start.sh"
    echo ""
    echo "Or:"
    echo "  npm start"
else
    echo ""
    echo "❌ Installation failed!"
    exit 1
fi

