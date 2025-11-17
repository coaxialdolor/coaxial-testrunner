# Git Setup Instructions for Coaxial Test Runner

Follow these steps to initialize git and push to a new GitHub repository.

## Step 1: Initialize Git Repository

```bash
cd ~/Desktop/coaxial-testrunner
git init
```

## Step 2: Add All Files

```bash
git add .
```

## Step 3: Create Initial Commit

```bash
git commit -m "Initial commit: Coaxial Test Runner - Standalone cross-platform test runner for Playwright tests"
```

## Step 4: Create GitHub Repository

1. Go to https://github.com/new
2. Repository name: `coaxial-testrunner` (or your preferred name)
3. Description: "Standalone cross-platform test runner for Playwright tests with WSL support"
4. Choose Public or Private
5. **DO NOT** initialize with README, .gitignore, or license (we already have these)
6. Click "Create repository"

## Step 5: Add Remote and Push

After creating the repository, GitHub will show you commands. Use these:

```bash
# Add remote (replace YOUR_USERNAME with your GitHub username)
git remote add origin https://github.com/YOUR_USERNAME/coaxial-testrunner.git

# Rename branch to main (if needed)
git branch -M main

# Push to GitHub
git push -u origin main
```

## Alternative: Using SSH

If you prefer SSH:

```bash
# Add remote with SSH
git remote add origin git@github.com:YOUR_USERNAME/coaxial-testrunner.git

# Push to GitHub
git push -u origin main
```

## Complete Command Sequence

Here's the complete sequence in one go (replace YOUR_USERNAME):

```bash
cd ~/Desktop/coaxial-testrunner
git init
git add .
git commit -m "Initial commit: Coaxial Test Runner - Standalone cross-platform test runner for Playwright tests"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/coaxial-testrunner.git
git push -u origin main
```

## After Setup

Once pushed, you can clone it anywhere:

```bash
git clone https://github.com/YOUR_USERNAME/coaxial-testrunner.git
cd coaxial-testrunner
npm install
```

## Updating the Repository

When you make changes:

```bash
git add .
git commit -m "Description of changes"
git push
```

