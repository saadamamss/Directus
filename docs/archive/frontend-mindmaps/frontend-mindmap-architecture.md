# DataForge Frontend Architecture Mind Map

## Overview
- **Framework**: Next.js 2024 (App Router)
- **State Management**: Zustand
- **UI Library**: Custom UI components with Tailwind CSS
- **Icons**: Lucide-React
- **HTTP Client**: Custom API client
- **Database**: Backend API (not frontend-specific)

## Project Structure

### Root Level
- **public/**: Static assets (logos, images)
- **src/**: Main source code
  - **app/**: Next.js app router pages and layout
  - **components/**: Reusable UI components
  - **features/**: Feature-specific components (by domain)
  - **stores/**: Zustand state management
  - **types/**: TypeScript type definitions
  - **shared/**: Shared utilities and constants
  - **lib/**: Library code (API clients, hooks, utilities)
  - **hooks/**: Custom React hooks

### Key Directories Explained

#### `src/app/`
- **layout.tsx**: Root layout with metadata
- **page.tsx**: Redirects to admin/login
- **admin/**: Main admin dashboard area
  - **layout.tsx**: Admin layout with query provider
  - **(auth)/**: Authentication routes
    - **layout.tsx**: Auth layout (login screen)
    - **login/page.tsx**: Login form
  - **(dashboard)/**: Main dashboard content
    - **layout.tsx**: Dashboard layout with sidebar
    - **page.tsx**: Redirects to first collection
    - **content/**: Content management
      - **[collection]/page.tsx**: Collection items list
      - **[collection]/[id]/page.tsx**: Item form (create/edit)
    - **settings/**: Settings area
      - **data-model/**: Data model configuration
        - **layout.tsx**: Settings layout
        - **page.tsx**: Collection settings overview
        - **[collection]/page.tsx**: Field management for collection

#### `src/components/`
- **layout/**: Layout components (Sidebar, Header, etc.)
- **ui/**: Base UI components (Button, Input, Table, etc.)
- **collections/**: Collection-related components
- **fields/**: Field-related components
- **auth/**: Authentication components
- **files/**: File management components

#### `src/features/`
- **items/**: Item management features
- **fields/**: Field management features
- **collections/**: Collection management features
- **files/**: File management features

#### `src/stores/`
- **authStore.ts**: Authentication state
- **appStore.ts**: Application state (last accessed collection, etc.)

#### `src/lib/`
- **api/**: API client modules
- **query/**: React Query providers and hooks
- **utils/**: Utility functions

## Main Entry Points

### 1. **Login Flow**
- `/` → Redirect to `/admin/login`
- `/admin/login` → Simple email/password form
- Successful login → Redirect to `/admin/dashboard`

### 2. **Dashboard Layout**
- `/admin` → Sidebar + Main Content Area
- Sidebar sections:
  - **Content**: Collection list and items
  - **Settings**: Data model configuration
  - **Files**: File management

### 3. **Content Management**
- `/admin/content/[collection]` → Collection items list
- `/admin/content/[collection]/+` → Create new item
- `/admin/content/[collection]/[id]` → Edit item form

### 4. **Data Model Management**
- `/admin/settings/data-model` → Collection list
- `/admin/settings/data-model/[collection]` → Field management

### 5. **File Management**
- `/admin/files` → File library
- Folder tree navigation

## Technology Stack

### Core
- **Next.js**: React framework with SSR/SSG
- **React 18+**: Latest React with concurrent features
- **TypeScript**: Type-safe JavaScript
- **Tailwind CSS**: Utility-first CSS framework
- **Zustand**: Lightweight state management
- **React Query**: Server state management

### UI Components
- **Lucide-React**: Icon library
- **Custom UI**: Buttons, inputs, tables, dialogs

### API Communication
- **Axios**: HTTP client (assumed)
- **React Query**: Data fetching and caching
- **Zod**: Validation (assumed)

### Build Tools
- **Vite**: Build tool for Next.js
- **SWC**: Rust-based compiler
- **PostCSS**: CSS processing
- **ESLint**: Code quality
- **Prettier**: Code formatting

## Data Flow

### Authentication Flow
```
User enters credentials → Login mutation → API call → Store token in localStorage → Redirect to dashboard
```

### Content Loading
```
Page render → React Query hooks → API calls → Data caching → Render components
```

### State Management
```
Zustand stores → React context → Component consumption → Actions → API updates
```

## Key Features

### Authentication
- Email/password login
- Session management
- Protected routes (AuthGuard)

### Data Modeling
- Collection creation
- Field management (types, validation, interfaces)
- Field reordering and configuration

### Content Management
- CRUD operations for items
- Search and filtering
- Pagination
- Bulk actions (delete)

### File Management
- File upload
- File library
- Image previews
- File selection for fields

### UI/UX
- Responsive design
- Drag and drop (field reordering)
- Modal dialogs
- Form validation
- Real-time feedback

## Conventions

### File Naming
- `.tsx`: TypeScript React components
- `.ts`: TypeScript modules
- `[param].tsx`: Dynamic route segments

### Component Structure
- **Custom hooks**: `use*`
- **Context providers**: `Provider` suffix
- **Utility functions**: `camelCase`
- **Components**: `PascalCase`

### Styling
- **Tailwind classes**: Inline styling
- **Custom CSS**: `globals.css` for global styles
- **Font**: Inter (via Google Fonts)

## Performance Optimizations

### Next.js Features
- **Static Site Generation (SSG)**: For static pages
- **Server-Side Rendering (SSR)**: For dynamic content
- **Incremental Static Regeneration (ISR)**: For auto-updating content
- **Image Optimization**: Next.js Image component

### React Features
- **Suspense**: Loading states
- **Concurrent Rendering**: Better UX
- **Memoization**: `React.memo`, `useMemo`, `useCallback`

### Data Fetching
- **React Query**: Caching, background fetching
- **Prefetching**: `prefetch` in links
- **Parallel fetching**: `Promise.all` for related data

## Error Handling

### API Errors
- **React Query**: Error boundaries
- **Error boundaries**: Component-level error handling
- **Toast notifications**: User feedback

### Form Validation
- **Client-side**: HTML5 validation, custom checks
- **Server-side**: API response validation

## Security Considerations

### Authentication
- **JWT tokens**: Stored in localStorage (consider httpOnly cookies)
- **CSRF protection**: (Check if implemented)
- **XSS prevention**: Content security policies

### Data Validation
- **Schema validation**: Zod (assumed)
- **Server-side validation**: API layer
- **Input sanitization**: Prevent injection attacks

## Testing Strategy

### Unit Tests
- **React Testing Library**: Component testing
- **Jest**: Test runner
- **Vitest**: Alternative (not used yet)

### Integration Tests
- **Cypress**: End-to-end testing
- **Playwright**: Alternative (not used yet)

### Coverage
- **Component logic**: Unit tests
- **User flows**: E2E tests
- **API integration**: Mocked tests

## Deployment

### Environment Variables
- **.env.local**: Local development
- **.env.production**: Production settings

### CI/CD
- **GitHub Actions**: Automated testing and deployment
- **Docker**: Containerization

## Monitoring

### Error Tracking
- **Sentry**: Error reporting (assumed)
- **LogRocket**: Session replay (assumed)

### Performance
- **Lighthouse**: Audits
- **Web Vitals**: Real-user monitoring

## Future Improvements

### Architecture
- **Micro-frontends**: Split by feature
- **Monorepo**: Multiple packages
- **Design system**: Component library

### Performance
- **Code splitting**: Dynamic imports
- **Image optimization**: Next.js Image component
- **Bundle analysis**: Bundle analyzer

### Developer Experience
- **Storybook**: Component development
- **Testing library**: Improved test utilities
- **TypeScript**: Better type coverage

## Key Files to Know

### Main Layout
- `src/app/layout.tsx`: Root layout
- `src/app/admin/layout.tsx`: Admin layout

### Authentication
- `src/app/admin/(auth)/layout.tsx`: Auth layout
- `src/app/admin/login/page.tsx`: Login page
- `src/components/auth/AuthGuard.tsx`: Protected route guard
- `src/stores/authStore.ts`: Auth state

### Dashboard
- `src/app/admin/(dashboard)/layout.tsx`: Dashboard layout
- `src/app/admin/(dashboard)/page.tsx`: Dashboard redirect
- `src/components/layout/MenuSidebar.tsx`: Sidebar navigation
- `src/components/layout/PageHeader.tsx`: Page header

### Content Management
- `src/app/admin/(dashboard)/content/[collection]/page.tsx`: Collection items list
- `src/app/admin/(dashboard)/content/[collection]/[id]/page.tsx`: Item form

### Data Model
- `src/app/admin/(dashboard)/settings/data-model/page.tsx`: Collection settings
- `src/app/admin/(dashboard)/settings/data-model/[collection]/page.tsx`: Field management
- `src/features/fields/components/FieldTypeDrawer/`: Field configuration components

### File Management
- `src/app/admin/(dashboard)/files/page.tsx`: File library
- `src/components/files/FileLibraryDrawer.tsx`: File picker

### UI Components
- `src/components/ui/table.tsx`: Table component
- `src/components/ui/button.tsx`: Button component
- `src/components/ui/input.tsx`: Input component

### API & Data
- `src/lib/api/`: API modules
- `src/lib/query/providers.tsx`: React Query provider
- `src/lib/query/hooks/`: Custom query hooks
- `src/stores/appStore.ts`: App state

## Development Patterns

### Custom Hooks
- **useAuthStore**: Authentication state
- **useAppStore**: Application state
- **use*Query**: Data fetching hooks

### Higher-Order Components
- **AuthGuard**: Route protection
- **MenuProvider**: Sidebar state

### Context Providers
- **MenuContext**: Sidebar toggle state
- **ReactQueryProvider**: Data fetching context

## Common Patterns

### Data Fetching
```tsx
const { data, isLoading } = useCollections();
const { data: fields } = useFields(collectionId);
```

### Form Handling
```tsx
const [values, setValues] = useState({});
const handleSubmit = async (e) => {
  e.preventDefault();
  await createItemMutation.mutateAsync(payload);
};
```

### State Management
```tsx
const useAuthStore = create<AuthState>((set) => ({
  setUser: (user) => set({ user, isAuthenticated: !!user }),
}));
```

### Navigation
```tsx
import { useRouter } from "next/navigation";
const router = useRouter();
router.push(`/admin/content/${collectionName}`);
```

## Gotchas & Best Practices

### Performance
- **Avoid unnecessary re-renders**: Use `React.memo`, `useMemo`, `useCallback`
- **Lazy load**: Dynamic `import()` for heavy components
- **Optimize images**: Use Next.js Image component

### State Management
- **Keep state local when possible**: Don't overuse Zustand
- **Normalize data**: For complex state structures
- **Use selectors**: For efficient state access

### Error Handling
- **Always handle loading states**: `isLoading` flags
- **Graceful error messages**: User-friendly errors
- **API error boundaries**: Centralized error handling

### Code Quality
- **TypeScript**: Use strict mode
- **ESLint**: Follow rules
- **Prettier**: Consistent formatting

## Debugging Tips

### Common Issues
- **404 errors**: Check route segments
- **Authentication failures**: Check localStorage tokens
- **API errors**: Check network tab, error boundaries

### Tools
- **React DevTools**: Component inspection
- **Redux DevTools**: Zustand store inspection
- **Browser DevTools**: Network, console, performance

### Logging
- **Console.log**: Quick debugging
- **Error boundaries**: Catch component errors
- **Sentry**: Production error tracking

## Summary
This is a modern Next.js application with a focus on data management and content creation. The architecture follows best practices with clear separation of concerns, type safety, and a component-driven UI.