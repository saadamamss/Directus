# Routing & Navigation Structure Mind Map

## Overview
The frontend uses Next.js App Router for client-side routing. The routing structure follows a hierarchical pattern with nested layouts for different sections of the admin dashboard.

## Main Routes

### **Root Redirect**
- **Path**: `/`
- **Component**: `src/app/page.tsx`
- **Behavior**: Redirects to `/admin/login`
- **Purpose**: Clean entry point, forces authentication

### **Authentication Routes**
- **Group**: `/admin/(auth)`
- **Layout**: `src/app/admin/(auth)/layout.tsx`
- **Protected**: No, publicly accessible
- **Routes**:
  - `/admin/login` → Login page

### **Admin Dashboard Routes**
- **Group**: `/admin`
- **Layout**: `src/app/admin/layout.tsx`
- **Middleware**: AuthGuard (checks authentication)
- **Protected**: Yes, requires authentication
- **Sections**:

#### **Dashboard Layout**
- **Path**: `/admin`
- **Component**: `src/app/admin/(dashboard)/layout.tsx`
- **Features**: 
  - Sidebar navigation
  - Page header
  - Main content area
  - AuthGuard protection

#### **Content Section**
- **Path**: `/admin/content/[collection]`
- **Component**: `src/app/admin/(dashboard)/content/[collection]/page.tsx`
- **Dynamic**: Yes, collection name as parameter
- **Purpose**: List items for a specific collection
- **Example**: `/admin/content/products` displays all products

#### **Item Form Section**
- **Path**: `/admin/content/[collection]/[id]`
- **Component**: `src/app/admin/(dashboard)/content/[collection]/[id]/page.tsx`
- **Dynamic**: Yes, collection name and item ID as parameters
- **Purpose**: Create or edit items
- **Example**: 
  - `/admin/content/products/+` → Create new product
  - `/admin/content/products/123` → Edit product with ID 123

#### **Settings Section**
- **Path**: `/admin/settings/data-model`
- **Component**: `src/app/admin/(dashboard)/settings/data-model/page.tsx`
- **Purpose**: Collection list and data model overview

#### **Collection Settings Section**
- **Path**: `/admin/settings/data-model/[collection]`
- **Component**: `src/app/admin/(dashboard)/settings/data-model/[collection]/page.tsx`
- **Dynamic**: Yes, collection name as parameter
- **Purpose**: Field management for specific collection
- **Example**: `/admin/settings/data-model/products` manages fields for products collection

#### **Files Section**
- **Path**: `/admin/files`
- **Component**: `src/app/admin/(dashboard)/files/page.tsx`
- **Purpose**: File library and management

## Route Parameters

### **Dynamic Parameters**
- `[collection]`: Collection name (slug)
- `[id]`: Item ID (numeric or special `+` for create)

### **Parameter Types**
- **Collection name**: String, lowercase, kebab-case
- **Item ID**: Number (as string) or `+` for create new item

### **Parameter Validation**
- **Collection existence**: Checked in page component
- **Item existence**: Checked via API call
- **Special cases**: `+` treated as create mode

## Route Groups & Organization

### **Route Groups Used**
```typescript
// Group: auth
/admin/(auth)/login -> src/app/admin/(auth)/login/page.tsx

// Group: dashboard
/admin/(dashboard)/content/[collection] -> ...
/admin/(dashboard)/content/[collection]/[id] -> ...
/admin/(dashboard)/settings/data-model -> ...
/admin/(dashboard)/settings/data-model/[collection] -> ...
/admin/(dashboard)/files -> ...
```

### **Benefits of Route Groups**
- **Shared layouts**: Common layout for all dashboard pages
- **Middleware**: Apply auth protection to entire group
- **Code organization**: Related routes grouped together
- **Performance**: Shared code split

## Navigation Components

### **Sidebar Navigation**
- **Location**: `src/components/layout/MenuSidebar.tsx`
- **Features**:
  - Collection list (dynamic)
  - Settings links
  - Files link
  - Active state highlighting
  - Collapsible (in drawer)

### **Icon Sidebar**
- **Location**: `src/components/layout/IconSidebar.tsx`
- **Features**:
  - Minimal icon-based navigation
  - Used in main dashboard layout
  - Shows icons for main sections

### **Link Components**
- **Next.js Link**: `next/link` for client-side navigation
- **Custom links**: Styled navigation items
- **Active state**: Visual feedback for current page

## Navigation Flow

### **User Journey**
```
1. User visits /
2. Redirect to /admin/login
3. User logs in
4. Redirect to /admin (dashboard)
5. User clicks collection in sidebar
6. Navigate to /admin/content/products
7. User clicks item row
8. Navigate to /admin/content/products/123
9. User edits and saves
10. Stay on same page with updated data
11. User clicks back button
12. Return to /admin/content/products
```

### **Navigation Patterns**
- **Redirects**: After login, after save
- **Back button**: Standard browser back or UI back button
- **Breadcrumbs**: (Could be added) Current location path
- **Active states**: Visual indication of current section

## Route Protection

### **AuthGuard Middleware**
```tsx
// src/components/auth/AuthGuard.tsx
'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/stores/authStore';

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, isLoading } = useAuthStore();
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      setAllowed(isAuthenticated && !!user);
    }
  }, [isLoading, isAuthenticated, user]);

  if (isLoading) {
    return <Loader />; // Loading spinner
  }

  if (!allowed) {
    return <Navigate to="/admin/login" />; // Redirect to login
  }

  return <>{children}</>;
}
```

### **Route Protection Strategy**
- **Public routes**: `/admin/login` (no protection)
- **Protected routes**: All `/admin/*` routes
- **Protection method**: Wrap with AuthGuard component
- **Redirect**: Unauthenticated users to login

## Dynamic Routing

### **Catch-all Routes**
- **Not used** in current implementation
- **Potential use**: For wildcard paths or error pages

### **Optional Parameters**
- **Not used** in current implementation
- **Potential use**: For optional ID in item form

### **Query Parameters**
- **Used for**: Folder navigation in file library
- **Example**: `/admin/files?folder=123`
- **State**: Managed via `useSearchParams` hook

## Navigation State Management

### **Browser History**
- **Next.js handles**: Client-side navigation
- **Browser back button**: Works naturally
- **Programmatic navigation**: `useRouter().push()`

### **Router Hooks**
```typescript
import { useRouter } from 'next/navigation';

const router = useRouter();

// Navigation methods
router.push('/admin/content/products'); // Navigate
router.replace('/admin/content/products'); // Replace current history
router.refresh(); // Refresh current page
router.back(); // Go back
router.prefetch(); // Prefetch page
```

### **Search Params Management**
```typescript
import { useSearchParams } from 'next/navigation';

const searchParams = useSearchParams();
const setSearchParams = useSetSearchParams();

// Update query parameters
setSearchParams({ folder: '123', page: '2' });
```

## Route Loading States

### **Loading Boundaries**
```tsx
// Use Suspense for loading states
<Suspense fallback={<Loading />}>
  <Component />
</Suspense>

// Or handle loading in component
const { data, isLoading } = useQuery();
if (isLoading) return <Loading />;
```

### **Loading Strategies**
- **Concurrent rendering**: Suspense boundaries
- **Skeleton loaders**: Placeholder content
- **Spinners**: Loading indicators
- **Lazy loading**: Dynamic imports for heavy components

## Error Handling

### **404 Handling**
- **Not implemented**: Should add 404 page
- **Potential implementation**: Catch-all route with 404 component
- **Error page**: Custom 404 page with navigation back

### **Route Errors**
- **Invalid collection**: Redirect to first collection or settings
- **Invalid item ID**: Show error message or redirect
- **API errors**: Display error in UI

## Route Optimization

### **Code Splitting**
- **Automatic**: Next.js automatic code splitting
- **Route-based**: Each route is a separate chunk
- **Lazy loading**: Dynamic imports for heavy components

### **Prefetching**
```tsx
// Next.js automatic prefetching
// Link component automatically prefetches
<Link href="/admin/content/products" prefetch={true} />

// Programmatic prefetching
router.prefetch('/admin/content/products');
```

### **Performance Considerations**
- **Bundle sizes**: Keep routes lean
- **Loading states**: Important for UX
- **Caching**: React Query for data, browser for routes
- **Image optimization**: Next.js Image component

## Testing Routes

### **Unit Tests**
```typescript
// Test route protection
test('AuthGuard redirects unauthorized users', () => {
  render(<AuthGuard><ProtectedComponent /></AuthGuard>);
  expect(screen.getByText('Login')).toBeInTheDocument();
});

// Test route parameters
test('Collection page uses collection parameter', () => {
  render(<CollectionPage params={{ collection: 'products' }} />);
  expect(screen.getByText('Products')).toBeInTheDocument();
});
```

### **Integration Tests**
```typescript
// Test full navigation flow
test('User can navigate from list to form and back', async () => {
  // Login
  await login('test@test.com', 'password');
  
  // Navigate to collection
  await navigate('/admin/content/products');
  
  // Click item
  await screen.findByText('Product 1').click();
  
  // Should be on item form
  expect(screen.getByText('Edit Product')).toBeInTheDocument();
  
  // Click back
  await screen.findByText('Back').click();
  
  // Should be back on list
  expect(screen.getByText('Products')).toBeInTheDocument();
});
```

### **E2E Tests**
```typescript
// Cypress test
describe('Navigation', () => {
  it('navigates from login to dashboard', () => {
    cy.visit('/admin/login');
    cy.get('[data-testid="email"]').type('test@test.com');
    cy.get('[data-testid="password"]').type('password');
    cy.get('[data-testid="login-button"]').click();
    cy.location().should((loc) => {
      expect(loc.pathname).to.eq('/admin');
    });
  });
});
```

## Future Routing Improvements

### **Feature Additions**
- **Breadcrumbs**: Show current location path
- **Search navigation**: Search and jump to items
- **Recent items**: Quick access to recently viewed
- **Favorites**: Bookmark frequently accessed items

### **Performance Improvements**
- **Route-based code splitting**: More granular splitting
- **Service worker**: Offline navigation
- **Prefetch on hover**: Prefetch when hovering over links
- **Navigation hints**: Show loading states during navigation

### **Advanced Routing**
- **Conditional routes**: Show/hide routes based on permissions
- **Route middleware**: Advanced route protection
- **Server components**: More server-rendered routes
- **Static optimization**: More static generation

## Common Issues & Solutions

### **Issue: Route parameters not updating**
**Solution**: Use `useRouter` or `useParams` to access parameters, ensure dependencies are tracked

### **Issue: Protected routes not redirecting**
**Solution**: Check AuthGuard implementation, ensure it wraps protected routes

### **Issue: Loading states not showing**
**Solution**: Use Suspense properly, handle loading states in components

### **Issue: Browser back button not working**
**Solution**: Check route grouping, ensure proper history management

### **Issue: 404 errors on dynamic routes**
**Solution**: Verify route file naming, check parameter validation

## Best Practices

### **Route Organization**
- **Group related routes**: Use route groups for shared layouts
- **Keep routes simple**: One component per route
- **Use descriptive names**: Clear file and route names
- **Organize by feature**: Group by functionality

### **Performance**
- **Lazy load heavy components**: Dynamic imports
- **Prefetch important routes**: User is likely to visit
- **Optimize loading states**: Skeleton loaders, spinners
- **Minimize re-renders**: React.memo, useCallback

### **User Experience**
- **Clear navigation**: Intuitive menu structure
- **Feedback**: Loading states, success messages
- **Consistency**: Uniform look and feel
- **Accessibility**: Keyboard navigation, ARIA labels

## Summary
The routing structure is well-organized with clear separation between authentication and dashboard areas. The use of Next.js App Router provides excellent performance and developer experience. The main areas for improvement are error handling (404 pages) and advanced navigation features (breadcrumbs, search).