# Project Structure & File Organization Mind Map

## Overview
The DataForge frontend project follows a modular, feature-based architecture using Next.js App Router. The structure is organized by functionality with clear separation of concerns.

## Root Directory Structure

### **`/` - Project Root**
```
├── .claude/              # Claude Code configuration
├── backend/              # Backend server (Node.js/Express)
├── docs/                 # Project documentation
├── frontend/             # Frontend application (Next.js)
├── node_modules/         # JavaScript dependencies
├── tasks/                # Task management files
├── .gitignore            # Git ignore patterns
├── package.json          # JavaScript project manifest
├── package-lock.json     # Dependency lockfile
└── README.md             # Project readme
```

### **`frontend/` - Frontend Application**
```
frontend/
├── .git/                 # Git version control
├── .next/                # Next.js build output
├── node_modules/         # Frontend dependencies
├── public/               # Static assets
│   └── logo.svg          # Application logo
├── src/                  # Source code
│   ├── app/              # Next.js App Router pages
│   ├── components/       # Reusable UI components
│   ├── features/         # Feature-specific components
│   ├── stores/           # Zustand state management
│   ├── types/            # TypeScript type definitions
│   ├── shared/           # Shared utilities and constants
│   ├── lib/              # Library code (API, hooks, utils)
│   ├── hooks/            # Custom React hooks
│   ├── styles/           # CSS/SCSS files (if any)
│   ├── utils/            # Utility functions
│   └── globals.css       # Global CSS styles
├── .env.local            # Environment variables
├── next.config.js        # Next.js configuration
├── next-env.d.ts         # Next.js TypeScript types
├── package.json          # Frontend dependencies
├── tsconfig.json         # TypeScript configuration
└── tsconfig.tsbuildinfo  # TypeScript build info
```

## Source Code Structure (`src/`)

### **`src/app/` - Next.js Pages & Layouts**
```
app/
├── layout.tsx           # Root layout (HTML structure)
├── page.tsx             # Root page (redirects to login)
├── admin/               # Admin dashboard routes
│   ├── layout.tsx       # Admin layout (query provider)
│   ├── (auth)/          # Authentication routes
│   │   ├── layout.tsx   # Auth layout (centered)
│   │   └── login/       # Login page
│   │       └── page.tsx  # Login form
│   └── (dashboard)/     # Main dashboard
│       ├── layout.tsx   # Dashboard layout (sidebar)
│       ├── page.tsx     # Dashboard redirect
│       ├── content/     # Content management
│       │   ├── [collection]/page.tsx     # Item list
│       │   └── [collection]/[id]/page.tsx # Item form
│       ├── settings/    # Settings area
│       │   └── data-model/
│       │       ├── layout.tsx
│       │       ├── page.tsx
│       │       └── [collection]/page.tsx
│       └── files/       # File management
│           └── page.tsx
```

### **`src/components/` - Reusable UI Components**
```
components/
├── layout/              # Layout components
│   ├── IconSidebar.tsx  # Icon-based sidebar
│   ├── MenuSidebar.tsx  # Text-based sidebar
│   ├── MenuContext.tsx  # Sidebar state context
│   └── PageHeader.tsx   # Page header with back button
├── ui/                  # Base UI components
│   ├── button.tsx       # Button component
│   ├── input.tsx        # Input field
│   ├── select.tsx       # Select dropdown
│   ├── table.tsx        # Table component
│   ├── checkbox.tsx     # Checkbox/toggle
│   ├── drawer.tsx       # Drawer/sidebar panel
│   ├── confirm-dialog.tsx # Confirmation dialog
│   └── ...              # Other base components
├── collections/         # Collection-related components
│   └── DataModelList.tsx # Item table component
├── fields/              # Field-related components
│   ├── FieldForm.tsx    # Field form component
│   ├── FieldTypeCard.tsx # Field card in list
│   └── ...              # Other field components
├── auth/                # Authentication components
│   └── AuthGuard.tsx    # Protected route component
├── files/               # File management components
│   └── FileLibraryDrawer.tsx # File picker drawer
└── shared/              # Shared components
    └── ...              # Components used across features
```

### **`src/features/` - Feature-Specific Components**
```
features/
├── items/               # Item management
│   ├── components/
│   │   ├── ItemsTable/
│   │   │   ├── index.tsx       # Table component
│   │   │   ├── columns.tsx     # Column definitions
│   │   │   └── hooks.ts        # Table hooks
│   │   └── ItemForm/
│   │       ├── index.tsx       # Main form component
│   │       ├── ItemFormField.tsx # Individual field renderer
│   │       ├── useItemForm.tsx  # Form hook
│   │       └── fields/         # Field-specific renderers
│   │           ├── NumberField.tsx
│   │           ├── ImageField.tsx
│   │           ├── FilesField.tsx
│   │           ├── M2OField.tsx
│   │           ├── O2MField.tsx
│   │           └── ...          # Other field types
│   └── hooks/
│       └── useItems.ts   # Item-related hooks
├── fields/              # Field management
│   ├── components/
│   │   ├── FieldTypeDrawer/
│   │   │   ├── index.tsx       # Field configuration drawer
│   │   │   ├── AdvancedMode.tsx # Advanced configuration
│   │   │   ├── SimpleMode.tsx  # Simple configuration
│   │   │   ├── tabs/           # Configuration tabs
│   │   │   │   ├── RelationshipTab.tsx
│   │   │   │   ├── FieldTab.tsx
│   │   │   │   ├── InterfaceTab.tsx
│   │   │   │   └── SchemaTab.tsx
│   │   │   └── constants.ts    # Configuration constants
│   │   └── interfaces/         # Interface-specific forms
│   │       ├── M2oInterfaceForm.tsx
│   │       ├── O2mInterfaceForm.tsx
│   │       ├── DropdownInterfaceForm.tsx
│   │       ├── InputInterfaceForm.tsx
│   │       ├── ColorInterfaceForm.tsx
│   │       └── interfacesByType.ts
│   └── hooks/
│       └── useAdvancedFieldForm.ts # Field form hook
└── collections/         # Collection management
│   └── components/
│       ├── CreateCollectionForm.tsx # Collection creation form
│       └── DataModelList.tsx     # Collection list (settings)
└── files/               # File management
    └── components/
        ├── FolderTree/
        │   └── index.tsx         # Folder tree component
        └── FileLibraryDrawer.tsx # File picker (already in components)
```

### **`src/stores/` - State Management**
```
stores/
├── authStore.ts         # Authentication state (user, token)
└── appStore.ts          # Application state (last accessed collection, settings route)
```

### **`src/types/` - TypeScript Definitions**
```
types/
├── api.ts               # API response types
├── fields.ts            # Field-related types
├── collections.ts       # Collection types
├── items.ts             # Item types
├── files.ts             # File types
└── index.ts             # Re-exports
```

### **`src/shared/` - Shared Utilities**
```
shared/
├── constants/           # Application constants
│   └── fieldTypes.ts    # Field type constants
└── utils/               # Utility functions
    └── format.ts        # Data formatting functions
```

### **`src/lib/` - Library Code**
```
lib/
├── api/                 # API clients
│   ├── index.ts         # Main API client
│   ├── client.ts        # HTTP client configuration
│   ├── auth.ts          # Authentication endpoints
│   ├── collections.ts   # Collection API
│   ├── fields.ts        # Field API
│   ├── items.ts         # Item API
│   ├── folders.ts       # Folder API
│ ├── relations.ts       # Relationship API
│   └── upload.ts        # File upload API
├── query/               # React Query integration
│   ├── providers.tsx    # React Query provider
│   ├── hooks/           # Custom query hooks
│   │   ├── auth.ts
│   │   ├── collections.ts
│   │   ├── fields.ts
│   │   ├── items.ts
│   │   ├── folders.ts
│   │   └── relations.ts
│   └── utils.ts         # Query utilities
├── utils/               # General utilities
│   └── lastCollection.ts # Last visited collection utilities
└── hooks/               # Custom React hooks
    ├── useAppPreloader.ts # App preloader
    ├── useLastCollectionInit.ts # Last collection initialization
    └── ...              # Other hooks
```

## Configuration Files

### **Root Level**
- **`.gitignore`**: Git ignore patterns
- **`package.json`**: Project manifest with scripts
- **`README.md`**: Project documentation

### **Frontend-Specific**
- **`frontend/package.json`**: Frontend dependencies and scripts
- **`frontend/next.config.js`**: Next.js configuration
- **`frontend/tsconfig.json`**: TypeScript compiler options
- **`frontend/.env.local`**: Local environment variables
- **`frontend/globals.css`**: Global CSS styles
- **`frontend/postcss.config.js`**: PostCSS configuration

## Build & Development

### **Scripts (in package.json)**
```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint \"**/*.{ts,tsx}\"",
    "format": "prettier --write \"**/*.{ts,tsx}\"",
    "test": "jest",
    "test:watch": "jest --watch"
  }
}
```

### **Development Workflow**
1. **Install dependencies**: `npm install`
2. **Run development server**: `npm run dev`
3. **Build for production**: `npm run build`
4. **Start production server**: `npm run start`
5. **Lint code**: `npm run lint`
6. **Format code**: `npm run format`

## Testing Strategy

### **Test Configuration**
- **Jest**: Test runner
- **React Testing Library**: Component testing
- **Vitest**: (Alternative, not used)
- **Testing Library**: Utilities for testing

### **Test Structure**
```
frontend/
└── __tests__/
    ├── components/       # Component tests
    ├── features/         # Feature tests
    ├── pages/            # Page tests
    └── utils/            # Utility tests
```

### **Test Types**
- **Unit tests**: Individual components and functions
- **Integration tests**: Multiple components working together
- **E2E tests**: Full user flows (Cypress or Playwright)

## Documentation

### **Inline Documentation**
- **TypeScript types**: Self-documenting code
- **JSDoc comments**: Function and component documentation
- **README files**: Directory-specific documentation

### **External Documentation**
- **`docs/` directory**: Project documentation
- **`FORMATS.md`**: Data formats documentation
- **`PLANS/` directory**: Implementation plans
- **`REFACTOR_PLAN.md`**: Refactoring plans

## Version Control

### **Git Configuration**
- **`.gitignore`**: Ignores node_modules, build output, environment files
- **Branch strategy**: Git Flow or simple feature branches
- **Commit messages**: Conventional commits (optional)

### **Repository Structure**
- **Monorepo**: Single repo for backend and frontend
- **Git hooks**: Pre-commit, commit-msg (optional)
- **CI/CD**: GitHub Actions for automated testing

## Deployment

### **Environment Variables**
- **`.env.local`**: Local development variables
- **`.env.production`**: Production variables
- **Environment-specific**: Staging, production configurations

### **Deployment Targets**
- **Vercel**: Default for Next.js
- **Docker**: Containerized deployment
- **Custom server**: Node.js hosting

### **CI/CD Pipeline**
- **GitHub Actions**: Automated testing and deployment
- **Build steps**: Install, lint, test, build
- **Deployment**: Automatic on merge to main

## Package Management

### **Dependency Structure**
- **Monorepo**: Single `package.json` for frontend
- **Shared dependencies**: React, Next.js, Zustand, React Query
- **Dev dependencies**: Testing libraries, linters, formatters

### **Dependency Management**
- **npm**: Default package manager
- **yarn**: Alternative (not used)
- **pnpm**: Alternative (not used)
- **Updates**: Regular dependency updates

## Error Handling & Monitoring

### **Error Boundaries**
- **React Error Boundary**: Component-level error handling
- **Global error handler**: (Could be added) For uncaught errors

### **Monitoring**
- **Sentry**: Error tracking (assumed)
- **LogRocket**: Session replay (assumed)
- **Custom logging**: Console and file logging

### **Debugging**
- **React DevTools**: Component inspection
- **Redux DevTools**: Zustand store inspection
- **Browser DevTools**: Network, console, performance

## Security Considerations

### **Current Implementation**
- **HTTPS**: Required in production
- **CORS**: Should be configured on server
- **Rate limiting**: Should be implemented server-side
- **Input validation**: Basic HTML5 validation

### **Security Improvements**
- **XSS prevention**: Content security policies
- **CSRF protection**: Anti-CSRF tokens
- **SQL injection**: Parameterized queries
- **Authentication**: HttpOnly cookies for tokens
- **Authorization**: Role-based access control

## Performance Optimization

### **Current Optimizations**
- **Next.js features**: SSR, SSG, ISR
- **React Query**: Caching and background fetching
- **Code splitting**: Automatic route-based splitting
- **Image optimization**: Next.js Image component

### **Additional Optimizations**
- **Bundle analysis**: Identify large dependencies
- **Web Workers**: Heavy computations off main thread
- **Service Worker**: Offline capabilities
- **CDN**: Static asset delivery
- **Lazy loading**: Non-critical components

## Development Experience

### **Developer Tools**
- **ESLint**: Code quality enforcement
- **Prettier**: Code formatting
- **TypeScript**: Type safety
- **Husky**: Git hooks (optional)
- **Commitlint**: Commit message validation (optional)

### **Documentation**
- **README**: Project setup instructions
- **Inline comments**: Code explanations
- **Type definitions**: Self-documenting code
- **Architecture diagrams**: (Could be added) Visual documentation

## Summary
The project structure is well-organized, following modern best practices for Next.js development. The separation of concerns between features, components, and utilities makes the codebase maintainable and scalable. The main areas for improvement are testing coverage, documentation, and security hardening.