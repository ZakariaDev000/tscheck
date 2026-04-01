# tscheck

![Version](https://img.shields.io/badge/version-1.0.0-blue.svg) ![License](https://img.shields.io/badge/license-MIT-green.svg) ![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-3178C6.svg)

> Quick TypeScript project health checker — score, grade, and actionable fixes in one command.

## Features

- CLI tool
- TypeScript support

## Tech Stack

**Runtime:**
- TypeScript v6.0.2

## Prerequisites

- Node.js >= 18.0.0
- npm or yarn

## Installation

```bash
cd tscheck
npm install
```

Or install globally:

```bash
npm install -g tscheck
```

## Usage

### CLI

```bash
tscheck
```

### Available Scripts

| Script | Command |
|--------|---------|
| `npm run build` | `tsc` |
| `npm run start` | `node dist/index.js` |
| `npm run dev` | `tsc && node dist/index.js` |

## Project Structure

```
├── src
│   ├── analyzer.ts
│   ├── checks.ts
│   ├── formatter.ts
│   ├── index.ts
│   └── scorer.ts
├── .gitignore
├── package.json
├── README.md
└── tsconfig.json
```

## License

This project is licensed under the **MIT** license.

## Author

**Zakaria Kone**
