# UI Components & Design System Mind Map

## Overview
The UI design system for DataForge is built with Tailwind CSS and follows a clean, modern aesthetic with a primary blue color scheme. Components are custom-built for the application's specific needs.

## Design System

### Color Palette
- **Primary**: `#0ea5e9` (Sky blue)
- **Secondary**: `#6b7280` (Gray-400)
- **Background**: `#ffffff` (White)
- **Surface**: `#f9fafb` (Gray-50)
- **Border**: `#e5e7eb` (Gray-200)
- **Text**: `#111827` (Gray-900)
- **Muted Text**: `#6b7280` (Gray-400)
- **Danger**: `#ef4444` (Red-500)
- **Success**: `#10b981` (Green-500)

### Typography
- **Font Family**: Inter (via Google Fonts)
- **Headings**: Bold, larger sizes
- **Body**: Regular, readable sizes
- **Caps**: Small caps for labels
- **Weights**: 400/500/700 as needed

### Spacing & Layout
- **Container widths**: Max-w-md, max-w-lg, max-w-xl
- **Padding**: Consistent padding (px-4, py-3)
- **Margins**: Consistent spacing (gap-2, gap-4, gap-6)
- **Grid**: Responsive grid layouts
- **Flex**: Flexbox for alignment

### Border Radius
- **Small**: `rounded-sm` (2px)
- **Medium**: `rounded-md` (4px)
- **Large**: `rounded-lg` (6px)
- **Full**: `rounded-full` (pill shape)

### Shadows & Depth
- **Subtle**: `shadow-sm` (small shadow)
- **Medium**: `shadow-md` (medium shadow)
- **Focus**: `focus:ring` (ring on focus)

## Core Components

### 1. **Buttons**
- **Primary**: Blue background, white text, hover darkens
- **Secondary**: Gray background, dark text, hover lightens
- **Outline**: Border only, transparent background
- **Ghost**: White background, subtle shadow
- **Sizes**: Small, medium, large
- **States**: Enabled, disabled, loading (with spinner)

### 2. **Inputs**
- **Text**: Single-line text input
- **Textarea**: Multi-line text area
- **Number**: Numeric input with step
- **Date**: Date picker input
- **Select**: Dropdown with options
- **Checkbox**: Toggle or checkbox
- **Radio**: Radio button group
- **States**: Default, focus, error, disabled
- **Sizes**: Small, medium, large

### 3. **Cards**
- **Default**: White background, subtle border
- **Hover**: Lift effect on hover
- **Shadow**: Small shadow for depth
- **Content**: Flexible content area
- **Actions**: Action buttons on card

### 4. **Tables**
- **Header**: Sticky header, background color
- **Rows**: Alternating background or hover effect
- **Cells**: Padding, text alignment
- **Borders**: Bottom border for rows
- **Responsive**: Horizontal scroll on mobile
- **Selection**: Checkbox column for bulk actions

### 5. **Modals/Drawers**
- **Drawer**: Slide-over panel from right
- **Modal**: Centered overlay with backdrop
- **Sizes**: Small, medium, large
- **Header**: Title and close button
- **Body**: Scrollable content area
- **Footer**: Action buttons

### 6. **Notifications**
- **Toast**: Small popup at bottom right
- **Success**: Green background, checkmark
- **Error**: Red background, error icon
- **Info**: Blue background, info icon
- **Duration**: Auto-dismiss after 3-5 seconds

### 7. **Navigation**
- **Sidebar**: Collapsible navigation menu
- **Top bar**: (Not implemented) Could be added
- **Breadcrumbs**: (Not implemented) Could be added
- **Tabs**: (Not implemented) Could be added

## Component Categories

### Layout Components
- **PageHeader**: Common page header with back button and actions
- **Container**: Centered max-width container
- **Grid**: Responsive grid layouts
- **Flex**: Flexbox containers

### Form Components
- **InputField**: Text input with label
- **SelectField**: Dropdown with label
- **CheckboxField**: Checkbox with label
- **TextareaField**: Textarea with label
- **FormField**: Wrapper with validation state

### Data Display
- **DataTable**: Table component with sorting (future)
- **CardList**: Grid of cards
- **Badge**: Small status indicator
- **Tag**: Label for categorization
- **Avatar**: User profile image

### Feedback Components
- **Loader**: Spinner animation
- **Progress**: Progress bar
- **Skeleton**: Loading placeholder
- **Tooltip**: Hover tooltip (future)
- **Alert**: Warning or error message

### Overlay Components
- **Modal**: Full-screen overlay
- **Drawer**: Slide-over panel
- **Dialog**: Confirmation dialog
- **Toast**: Temporary notification

## Component Implementation Patterns

### Forward Refs
```tsx
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn("rounded-md border border-transparent transition-colors", className)}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
```

### Class Name Composition
```tsx
const classes = cn(
  "flex items-center justify-center",
  "px-4 py-2",
  "rounded-md",
  "text-sm font-medium",
  "transition-colors",
  variantClass,
  sizeClass,
  disabledClass,
  className
);
```

### State Handling
```tsx
const [loading, setLoading] = useState(false);
const [error, setError] = useState<string | null>(null);

const handleClick = async () => {
  setLoading(true);
  setError(null);
  try {
    await action();
  } catch (err) {
    setError(err.message);
  } finally {
    setLoading(false);
  }
};
```

## Design Tokens

### Colors
```tsx
// Defined in globals.css or theme provider
:root {
  --color-primary: #0ea5e9;
  --color-secondary: #6b7280;
  --color-background: #ffffff;
  --color-surface: #f9fafb;
  --color-border: #e5e7eb;
  --color-text: #111827;
  --color-muted: #6b7280;
  --color-danger: #ef4444;
  --color-success: #10b981;
}
```

### Spacing
```tsx
// Tailwind spacing scale
spacing-1: 0.25rem (4px)
spacing-2: 0.5rem (8px)
spacing-3: 0.75rem (12px)
spacing-4: 1rem (16px)
spacing-6: 1.5rem (24px)
spacing-8: 2rem (32px)
spacing-12: 3rem (48px)
```

### Typography
```tsx
// Font sizes
text-xs: 0.75rem (12px)
text-sm: 0.875rem (14px)
text-base: 1rem (16px)
text-lg: 1.125rem (18px)
text-xl: 1.25rem (20px)
text-2xl: 1.5rem (24px)
text-3xl: 1.875rem (30px)
text-4xl: 2.25rem (36px)
```

## Responsive Design

### Breakpoints
- **Mobile**: `< 768px` (default)
- **Tablet**: `≥ 768px`
- **Desktop**: `≥ 1024px`
- **Large Desktop**: `≥ 1280px`

### Responsive Classes
```tsx
// Mobile first approach
<div className="mobile:hidden tablet:block desktop:block">
  <!-- Content visible on tablet and desktop -->
</div>

<div className="mobile:block tablet:hidden desktop:hidden">
  <!-- Content visible only on mobile -->
</div>
```

### Container Widths
```tsx
<div className="max-w-md mx-auto">
  <!-- Content max width: 28rem (448px) -->
</div>

<div className="max-w-lg mx-auto">
  <!-- Content max width: 32rem (512px) -->
</div>

<div className="max-w-xl mx-auto">
  <!-- Content max width: 36rem (576px) -->
</div>

<div className="max-w-2xl mx-auto">
  <!-- Content max width: 42rem (672px) -->
</div>
```

## Accessibility

### Keyboard Navigation
- **Focus management**: Proper focus order
- **Skip links**: (Could be added) Skip to main content
- **Visible focus**: Clear focus indicators
- **Key handlers**: Enter, Space, Tab support

### ARIA Attributes
```tsx
<button aria-label="Close" aria-describedby="modal-description">
  <XIcon />
</button>

<div role="dialog" aria-modal="true" aria-labelledby="modal-title">
  {/* Dialog content */}
</div>
```

### Screen Reader Support
- **Semantic HTML**: Proper heading hierarchy
- **Alt text**: Images with meaningful descriptions
- **Labels**: All form inputs labeled
- **Live regions**: (Could be added) For dynamic updates

## Theming

### Current Theme
- **Light mode only**: Currently no dark mode
- **Primary color**: Sky blue (`#0ea5e9`)
- **Secondary color**: Gray scale
- **Accent colors**: Red for danger, green for success

### Theme Extension Points
```tsx
// Could add theme provider for custom theming
const themes = {
  light: {
    colors: {
      primary: '#0ea5e9',
      background: '#ffffff',
    },
  },
  dark: {
    colors: {
      primary: '#38bdf8',
      background: '#1f2937',
    },
  },
};
```

## Component Documentation

### Button Documentation
```tsx
/**
 * Button component with variants and sizes
 * @param variant - Button style: primary, secondary, outline, ghost
 * @param size - Button size: sm, md, lg
 * @param loading - Show loading spinner
 * @param disabled - Disable interaction
 * @param className - Additional CSS classes
 * @param children - Button content
 */
```

### Input Documentation
```tsx
/**
 * Input component with label and validation
 * @param label - Input label text
 * @param type - Input type: text, number, date, etc.
 * @param error - Error message (if any)
 * @param className - Additional CSS classes
 * @param children - Input content
 */
```

## Component Testing

### Unit Testing
```tsx
// Test button variants
test('renders primary button', () => {
  render(<Button variant="primary">Click me</Button>);
  expect(screen.getByText('Click me')).toHaveClass('bg-primary');
});

// Test input focus
test('input receives focus', () => {
  render(<Input label="Email" />);
  const input = screen.getByLabelText('Email');
  fireEvent.focus(input);
  expect(input).toHaveClass('focus:ring-primary');
});
```

### Accessibility Testing
```tsx
// Test ARIA labels
test('button has aria-label', () => {
  render(<Button>Close</Button>);
  expect(screen.getByRole('button')).toHaveAttribute('aria-label', 'Close');
});

// Test keyboard navigation
test('input is keyboard accessible', () => {
  render(<Input label="Search" />);
  const input = screen.getByLabelText('Search');
  fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });
  expect(input).toHaveFocus();
});
```

## Component Performance

### Memoization
```tsx
// Memoize expensive components
const ExpensiveComponent = React.memo(({ data }) => {
  // Component logic
});

// Use useCallback for event handlers
const handleClick = useCallback(() => {
  // Handler logic
}, [dependency]);
```

### Lazy Loading
```tsx
// Lazy load heavy components
const HeavyComponent = React.lazy(() => import('./HeavyComponent'));

// Wrap with Suspense
<Suspense fallback={<Loader />}>
  <HeavyComponent />
</Suspense>
```

## Design System Evolution

### Current State
- **Custom built**: All components custom
- **Tailwind only**: No external UI library
- **Limited components**: Basic set of components
- **No dark mode**: Currently light-only

### Future Improvements
- **Component library**: Consider Radix UI, Headless UI
- **Design tokens**: Extract to theme provider
- **Dark mode**: Add dark theme support
- **More components**: Expand component set
- **Storybook**: Component development environment
- **Test coverage**: Increase unit and E2E tests

## Summary
The UI design system is functional and clean but minimal. It effectively uses Tailwind CSS to create a consistent look and feel across the application. The component set covers basic needs but could be expanded for a more robust user experience.