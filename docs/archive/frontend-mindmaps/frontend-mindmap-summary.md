# DataForge Frontend Architecture - Comprehensive Guide

This document provides an overview of the DataForge frontend architecture based on the detailed mind maps created. It serves as a quick reference and guide for understanding, navigating, and working with the codebase.

## Architecture Overview

### Core Technology Stack
- **Framework**: Next.js 5+ (App Router)
- **Language**: TypeScript
- **State Management**: Zustand
- **Data Fetching**: React Query
- **UI Library**: Custom components with Tailwind CSS
- **Icons**: Lucide-React
- **Build Tool**: Vite (via Next.js)
- **Testing**: Jest + React Testing Library

### Main Application Areas
1. **Authentication**: Login system with email/password
2. **Data Modeling**: Collection and field management
3. **Content Management**: CRUD operations for items
4. **File Management**: File library and associations
5. **Dashboard**: Main admin interface

## Key Files Reference

### Main Entry Points
- `frontend/src/app/layout.tsx` - Root layout with metadata
- `frontend/src/app/page.tsx` - Redirects to login
- `frontend/src/app/admin/layout.tsx` - Admin dashboard layout
- `frontend/src/app/admin/login/page.tsx` - Login form

### Core Features
- **Data Model**: 
  - `src/app/admin/(dashboard)/settings/data-model/page.tsx`
  - `src/app/admin/(dashboard)/settings/data-model/[collection]/page.tsx`
  - `src/features/fields/components/FieldTypeDrawer/`

- **Content Management**:
  - `src/app/admin/(dashboard)/content/[collection]/page.tsx`
  - `src/app/admin/(dashboard)/content/[collection]/[id]/page.tsx`
  - `src/components/collections/DataModelList.tsx`

- **File Management**:
  - `src/app/admin/(dashboard)/files/page.tsx`
  - `src/components/files/FileLibraryDrawer.tsx`

### State Management
- `frontend/src/stores/authStore.ts` - Authentication state
- `frontend/src/stores/appStore.ts` - Application state

### API Integration
- `frontend/src/lib/api/` - API client modules
- `frontend/src/lib/query/providers.tsx` - React Query provider
- `frontend/src/lib/query/hooks/` - Custom query hooks

## Development Workflow

### Getting Started
1. **Install dependencies**: `npm install`
2. **Run development server**: `npm run dev`
3. **Access application**: http://localhost:3000

### Common Tasks

#### **Authentication**
```bash
# Login with any email/password (development)
# Production credentials provided separately
```

#### **Creating a Collection**
1. Navigate to `/admin/settings/data-model`
2. Click "Create Collection"
3. Enter collection name
4. Configure fields in collection settings

#### **Adding Fields**
1. Go to collection settings page
2. Click "+ Create Field"
3. Choose field type
4. Configure options
5. Save field

#### **Managing Content**
1. Navigate to `/admin/content/[collection]`
2. View items in table
3. Click item to edit
4. Click "+" to create new item
5. Use bulk actions for multiple items

#### **File Management**
1. Navigate to `/admin/files`
2. Use folder tree to navigate
3. Upload files using the upload button
4. Select files from library for item fields

## Debugging Tips

### Common Issues & Solutions

#### **Issue**: "Cannot access property of undefined" in collection pages
**Solution**: Check if collection exists, verify route parameters

#### **Issue**: API calls failing with 401 Unauthorized
**Solution**: Check authentication token, verify login status

#### **Issue**: Fields not rendering in item form
**Solution**: Verify field configuration, check API response for fields

#### **Issue**: File uploads not working
**Solution**: Check file size/type validation, verify API endpoint

#### **Issue**: Routes not protected
**Solution**: Ensure AuthGuard wraps protected routes

### Debugging Tools
- **React DevTools**: Inspect component hierarchy and state
- **Redux DevTools**: Inspect Zustand store changes
- **Browser DevTools**: Network tab for API calls, console for errors
- **Source Maps**: Debug TypeScript directly

## Testing Strategy

### Unit Tests
- **Location**: `frontend/__tests__/`
- **Command**: `npm test`
- **Focus**: Component rendering, utility functions, custom hooks

### Integration Tests
- **Focus**: Feature flows, API integration, state management
- **Tools**: React Testing Library, Jest

### E2E Tests
- **Tools**: Cypress or Playwright
- **Focus**: User journeys, authentication flow, CRUD operations

## Performance Considerations

### Current Optimizations
- **React Query caching**: Prevents unnecessary API calls
- **Code splitting**: Next.js automatic route-based splitting
- **Debounced search**: 300ms delay on search input
- **Pagination**: 15 items per page by default

### Additional Optimizations
- **Lazy load heavy components**: Use dynamic imports
- **Memoize expensive calculations**: `React.memo`, `useMemo`, `useCallback`
- **Optimize images**: Use Next.js Image component with proper sizing
- **Bundle analysis**: Use `webpack-bundle-analyzer` to identify large dependencies

## Security Best Practices

### Current State
- **HTTPS**: Required in production
- **CORS**: Should be configured on server
- **Rate limiting**: Should be implemented server-side
- **Input validation**: Basic HTML5 validation

### Improvements Needed
1. **Token storage**: Move from localStorage to HttpOnly cookies
2. **CSRF protection**: Implement anti-CSRF tokens
3. **Content Security Policy**: Prevent XSS attacks
4. **Input sanitization**: Validate and sanitize all user inputs
5. **Audit logging**: Track sensitive operations

## Extending the Application

### Adding New Features
1. **Create new route** in `src/app/`
2. **Add component** in `src/features/` or `src/components/`
3. **Create API client** in `src/lib/api/`
4. **Add React Query hook** in `src/lib/query/hooks/`
5. **Add state management** in `src/stores/` if needed
6. **Write tests** for new functionality

### Adding New Field Types
1. **Add field type constant** in `src/shared/constants/fieldTypes.ts`
2. **Create field renderer** in `src/features/items/components/ItemForm/fields/`
3. **Add to field configuration** in `src/features/fields/components/FieldTypeDrawer/`
4. **Update API** to support new field type if needed
5. **Add validation logic** as needed

### Adding New API Endpoints
1. **Update API client** in `src/lib/api/`
2. **Add React Query hook** in `src/lib/query/hooks/`
3. **Update TypeScript types** in `src/types/api.ts`
4. **Add error handling** for new endpoint
5. **Write tests** for API integration

## Common Patterns & Conventions

### File Naming
- **Components**: PascalCase (`Button.tsx`)
- **Hooks**: camelCase with `use` prefix (`useItems.ts`)
- **Utilities**: camelCase (`format.ts`)
- **Types**: PascalCase (`FieldType.ts`)

### Component Structure
- **Props interface**: First in file
- **Component function**: Second
- **Memoization**: Use `React.memo` for expensive components
- **Event handlers**: Use `useCallback` for functions passed to children

### API Integration
- **Error handling**: Always catch and display errors
- **Loading states**: Show skeleton loaders or spinners
- **Caching**: Use React Query for automatic caching
- **Invalidation**: Invalidate queries after mutations

### State Management
- **Local state**: Use `useState` for component-specific state
- **Global state**: Use Zustand for shared state
- **Selectors**: Use selectors for efficient state access
- **Actions**: Keep actions pure and predictable

## Migration & Upgrade Considerations

### Upgrading Next.js
1. **Check upgrade guide**: Follow Next.js migration guide
2. **Update dependencies**: Ensure all packages are compatible
3. **Run build**: Fix any build errors
4. **Test thoroughly**: All features should work

### Upgrading React
- **Check compatibility**: Ensure Next.js supports the version
- **Update TypeScript**: May need to update TypeScript version
- **Test hooks**: Ensure all custom hooks work with new React version

### Adding TypeScript Strictness
1. **Enable strict mode**: In `tsconfig.json`
2. **Fix type errors**: Gradually work through issues
3. **Add type assertions**: Where necessary
4. **Test thoroughly**: Ensure type changes don't break functionality

## Resources

### Documentation
- **Next.js Documentation**: https://nextjs.org/docs
- **React Documentation**: https://react.dev/
- **Tailwind CSS Documentation**: https://tailwindcss.com/docs
- **Zustand Documentation**: https://zustand-demo.pmnd.rs/
- **React Query Documentation**: https://react-query.tanstack.com/

### Community
- **Next.js GitHub**: https://github.com/vercel/next.js
- **React GitHub**: https://github.com/facebook/react
- **Stack Overflow**: Tag your questions with `next.js`, `reactjs`, `typescript`

## Summary
This guide provides a comprehensive overview of the DataForge frontend architecture. The codebase is well-structured with clear separation of concerns, making it maintainable and extensible. The main areas for improvement are testing coverage, security hardening, and performance optimization. Use the detailed mind maps as reference documentation for specific components and flows.