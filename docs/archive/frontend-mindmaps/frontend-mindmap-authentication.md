# Authentication Flow Mind Map

## Overview
The authentication system in DataForge is a simple email/password login system with session management. It uses Next.js App Router and Zustand for state management.

## Main Components

### 1. **Login Page**
- **Location**: `/admin/login`
- **File**: `src/app/admin/login/page.tsx`
- **Features**:
  - Email input field
  - Password input field (with show/hide toggle)
  - Submit button with loading state
  - Error message display
  - Logo display

### 2. **Auth Layout**
- **Location**: `/admin/(auth)`
- **File**: `src/app/admin/(auth)/layout.tsx`
- **Features**:
  - Centered container for login form
  - Background styling
  - Minimal layout focused on authentication

### 3. **Auth Guard**
- **Location**: `src/components/auth/AuthGuard.tsx`
- **Features**:
  - Protects routes from unauthenticated access
  - Redirects to login page if not authenticated
  - Wraps dashboard components

### 4. **Auth Store**
- **Location**: `src/stores/authStore.ts`
- **State**:
  - `user`: Current user object or null
  - `isAuthenticated`: Boolean flag
  - `isLoading`: Loading state during authentication
- **Actions**:
  - `setUser(user)`: Set user and authentication state
  - `setLoading(isLoading)`: Set loading state
  - `logout()`: Clear user session

## Authentication Flow

### **Login Process**
```
1. User navigates to / (root)
2. Root page redirects to /admin/login
3. User enters email and password
4. Form submission triggers useLogin hook
5. API call to authentication endpoint
6. Success response:
   - Token stored in localStorage (or cookies)
   - AuthStore.setUser called with user data
   - Redirect to /admin/dashboard
7. Error response:
   - Error message displayed
   - User stays on login page
```

### **Protected Route Access**
```
1. User tries to access /admin/dashboard
2. Dashboard layout includes AuthGuard
3. AuthGuard checks useAuthStore.isAuthenticated
4. If true: Render children components
5. If false: Redirect to /admin/login
```

### **Logout Process**
```
1. User clicks logout button (not implemented yet)
2. AuthStore.logout() clears user state
3. Token removed from storage
4. Redirect to login page
```

## API Integration

### Login Mutation
- **Hook**: `useLogin` from `src/lib/query/hooks/auth.ts`
- **API Endpoint**: `POST /api/auth/login` (assumed)
- **Payload**: `{ email, password }`
- **Response**: User object + authentication token

### Token Management
- **Storage**: `localStorage.getItem('token')` (assumed)
- **Header**: `Authorization: Bearer <token>` for API requests

## State Management

### Zustand Store Structure
```typescript
interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setUser: (user: User | null) => void;
  setLoading: (loading: boolean) => void;
  logout: () => void;
}
```

### Store Usage
```tsx
import { useAuthStore } from '@/stores/authStore';

const { user, isAuthenticated, isLoading } = useAuthStore();
```

## Security Features

### Current Implementation
- **HTTPS**: Required for production
- **Password masking**: Show/hide toggle
- **Input validation**: HTML5 email type
- **Rate limiting**: (Should be implemented server-side)

### Missing/Improvement Areas
- **Password strength requirements**
- **Remember me functionality**
- **Two-factor authentication**
- **Session timeout**
- **CSRF protection**
- **Brute force protection**

## Error Handling

### Login Errors
- **Invalid credentials**: Generic error message
- **Network errors**: Display connection error
- **Server errors**: Show generic error with retry option

### Authentication Errors
- **Token expired**: Redirect to login
- **Invalid token**: Clear session and redirect
- **API unavailable**: Show maintenance message

## UI/UX Considerations

### Loading States
- **Submit button**: Shows spinner when logging in
- **Form**: Disabled during submission
- **Dashboard**: AuthGuard handles loading states

### Form Validation
- **HTML5 required attribute**: Basic validation
- **Email format**: Browser validation
- **Password visibility**: User-friendly toggle

### Responsive Design
- **Mobile-first**: Works on all screen sizes
- **Centered layout**: Adapts to different viewports

## Testing Considerations

### Unit Tests
- **AuthStore**: Test state transitions
- **AuthGuard**: Test redirect logic
- **Login form**: Test input handling, submission

### Integration Tests
- **Login flow**: End-to-end testing
- **Protected routes**: Access verification
- **Logout flow**: Session clearing

### E2E Tests
- **Cypress**: Full authentication journey
- **Playwright**: Cross-browser testing

## Future Enhancements

### Feature Improvements
- **Social login**: Google, GitHub, etc.
- **Password reset**: Forgot password flow
- **Email verification**: New account verification
- **Session management**: Multiple devices
- **User profile**: Edit profile information

### Security Enhancements
- **HttpOnly cookies**: Better security
- **CORS configuration**: Restrict origins
- **Content Security Policy**: Prevent XSS
- **Audit logging**: Track authentication events

### User Experience
- **Remember me**: Persistent login
- **Biometric auth**: Fingerprint/Face ID
- **Magic links**: Passwordless login
- **SSO integration**: Enterprise authentication

## Key Files Reference

### Main Files
- `src/app/admin/login/page.tsx` - Login form implementation
- `src/app/admin/(auth)/layout.tsx` - Auth layout wrapper
- `src/components/auth/AuthGuard.tsx` - Protected route guard
- `src/stores/authStore.ts` - Zustand store for auth

### Supporting Files
- `src/lib/api/auth.ts` - API auth endpoints
- `src/lib/query/hooks/auth.ts` - React Query hooks for auth
- `src/components/ui/` - Reusable UI components used in login form

## Common Issues & Solutions

### Issue: "Invalid email or password" always shown
**Solution**: Check API endpoint and payload structure

### Issue: Redirect loop after login
**Solution**: Verify AuthGuard logic and route protection

### Issue: Password visibility toggle not working
**Solution**: Check input type handling and state management

### Issue: Login form not submitting
**Solution**: Check event handling and preventDefault usage

## Performance Considerations

### Optimization Opportunities
- **Lazy load AuthGuard**: Only when needed
- **Cache user data**: Use React Query for user profile
- **Minimize re-renders**: Optimize Zustand store usage

### Current State
- **Simple implementation**: Fast and straightforward
- **No heavy dependencies**: Lightweight
- **Minimal API calls**: Only on login

## Summary
The authentication system is functional but minimal. It provides basic email/password login with session management. The main areas for improvement are security enhancements and user experience features like social login and password reset.