#!/bin/bash

echo "HustleHub+ Backend Setup"
echo "============================"
echo ""

# Check if we're in the backend directory
if [ ! -f "package.json" ]; then
    echo "Please run this script from the backend/ directory"
    echo "   cd backend && ./setup.sh"
    exit 1
fi

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "Node.js is not installed. Please install Node.js v18 or higher."
    exit 1
fi

# Check npm
if ! command -v npm &> /dev/null; then
    echo "npm is not installed. Please install npm."
    exit 1
fi

# Check OpenSSL
if ! command -v openssl &> /dev/null; then
    echo "OpenSSL is not installed. SSL certificate generation will fail."
    echo "   Please install OpenSSL for HTTPS support."
fi

# Install dependencies
echo "Installing dependencies..."
npm install

# Setup environment
if [ ! -f .env ]; then
    echo "Creating .env file from .env.example..."
    cp .env.example .env
    echo " .env file created. Please update with your configuration."
fi

# Generate SSL certificates
echo "Generating SSL certificates..."
npm run generate-cert

# Create necessary directories
echo "Creating necessary directories..."
mkdir -p logs uploads config/ssl

# Run linting
echo "Running linter..."
npm run lint

echo ""
echo "Setup complete!"
echo ""
echo "To start the server:"
echo "  npm run dev    (development mode)"
echo "  npm start      (production mode)"
echo ""
echo "To run security audit:"
echo "  npm run security"
echo ""
echo "The server will be available at:"
echo "  https://localhost:3000"
echo ""
echo "For more information, see the README.md file."