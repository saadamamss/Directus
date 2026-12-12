# Content/Item Management Flow Mind Map

## Overview
The content management system handles CRUD operations for items within collections. It provides a table-based interface for viewing, searching, filtering, and editing items.

## Main Components

### 1. **Content List Page**
- **Location**: `/admin/content/[collection]`
- **File**: `src/app/admin/(dashboard)/content/[collection]/page.tsx`
- **Features**:
  - Table display of items
  - Search functionality
  - Pagination
  - Bulk delete
  - Column visibility toggle
  - Create new item button

### 2. **Item Form Page**
- **Location**: `/admin/content/[collection]/[id]`
- **File**: `src/app/admin/(dashboard)/content/[collection]/[id]/page.tsx`
- **Features**:
  - Dynamic form based on collection fields
  - Create/edit mode
  - File upload handling
  - Relationship field support
  - Save and delete functionality

### 3. **Item Table**
- **Location**: `src/components/collections/DataModelList.tsx`
- **Features**:
  - Table header with column toggles
  - Item rows with data preview
  - Selection checkboxes
  - Loading states
  - Empty states

### 4. **Item Form Renderer**
- **Location**: Inline in item form page
- **Features**:
  - Dynamic field rendering based on type
  - File upload handling
  - Relationship field UI
  - Validation and error handling

## Content Management Flow

### **Item List View**

#### **Page Layout**
```
Page Header:
- Back button
- Collection title
- Search input
- Bulk actions (delete)
- Create new item button

Main Content:
- Table with items
- Pagination controls
- Loading skeleton
- Empty state messages
```

#### **User Interactions**
```
1. View items:
   - Table displays items with selected fields
   - Click row to edit item
   - Click "Add Item" to create new item

2. Search items:
   - Type in search input
   - Debounced API call
   - Filter items by any field value

3. Paginate:
   - Click page numbers
   - Next/previous page buttons
   - Update page size (if implemented)

4. Bulk delete:
   - Select multiple items via checkboxes
   - Click trash icon
   - Confirm deletion
   - Items removed from table

5. Toggle columns:
   - Click eye icon in header
   - Show/hide columns
   - Update table display
```

### **Item Form View**

#### **Page Layout**
```
Page Header:
- Back button
- Page title (New/Edit)
- Save button (with loading state)
- Delete button (for existing items)

Form Content:
- Dynamic fields based on collection schema
- Grid layout (2-column default)
- Field-specific UI components
- Validation states
- Help text/notes

Side Panel/Modal:
- File library drawer
- Relationship selection
- Advanced options (if any)
```

#### **Field Types & Rendering**
```
Standard Fields:
- Text: Input field
- Textarea: Textarea with rows
- Wysiwyg: Rich text editor (future)
- Number: Number input with step
- Date: Date picker
- Boolean: Checkbox or toggle
- Dropdown: Select menu
- Radio: Radio button group
- Color: Color picker with presets
- Slider: Range input with value display

File Fields:
- Image: Preview with upload/replace/delete
- Files: List of files with upload/delete

Relationship Fields:
- M2O: Dropdown or searchable select
- O2M: Inline item references with create/select
- M2M: Checkbox list or multi-select
```

#### **Form Workflow**
```
1. Create new item:
   - Navigate to /collection/+
   - Form loads with default values
   - User fills fields
   - Click save
   - API creates item
   - Redirect to item list

2. Edit existing item:
   - Navigate to /collection/:id
   - Form loads with existing data
   - User modifies fields
   - Click save
   - API updates item
   - Stay on same page with updated data

3. Delete item:
   - Click delete button
   - Confirm deletion
   - API deletes item
   - Redirect to item list
```

## API Integration

### Items API
- **List items**: `GET /api/items?collection=:collection&page=:page&limit=:limit&search=:search`
- **Get item**: `GET /api/items/:id`
- **Create item**: `POST /api/items`
- **Update item**: `PUT /api/items/:id`
- **Delete items**: `DELETE /api/items` (bulk)
- **Batch operations**: Support for bulk create/update/delete

### Files API (for file fields)
- **Upload file**: `POST /api/upload`
- **Get file info**: `GET /api/files/:id`
- **Delete file**: `DELETE /api/files/:id`

## State Management

### React Query Hooks
```typescript
useItems(collectionName, { page, limit, search })  // List items
useItem(collectionName, id)                        // Single item
useCreateItem(collectionName)                      // Create mutation
useUpdateItem(collectionName)                      // Update mutation
useDeleteItems(collectionName)                     // Delete mutation
```

### Local State
```typescript
const [values, setValues] = useState<Record<string, unknown>>({});
const [filesFieldData, setFilesFieldData] = useState<Record<string, FileInfo[]>>();
const [selectedIds, setSelectedIds] = useState<Set<number>>();
```

## UI Components

### Table Components
- **Table**: Custom table component with sticky header
- **TableHeader**: Column headers with sorting (if implemented)
- **TableRow**: Item rows with hover effects
- **TableCell**: Data cells with truncation
- **Checkbox**: Row selection

### Form Components
- **Input**: Text input with label
- **Textarea**: Multi-line text input
- **Select**: Dropdown with options
- **Checkbox**: Boolean toggle
- **FileInput**: File upload with preview
- **RelationshipField**: Special handling for relationships

### Dialogs & Drawers
- **ConfirmDialog**: Confirmation for bulk delete
- **FileLibraryDrawer**: Select files from library
- **FieldTypeDrawer**: (Not used in item form)

## Data Flow

### **Item List Data Flow**
```
1. Page load → useItems hook called
2. API request to /api/items
3. Data cached by React Query
4. Table component renders items
5. Search input changes → update search state
6. Debounced API call with new search
7. Table updates with filtered items
```

### **Item Form Data Flow**
```
1. Page load → useItem hook called (if editing)
2. API request to /api/items/:id
3. Data populates values state
4. Form renders with field values
5. User types in input → setValues called
6. File upload → update filesFieldData
7. Save clicked → payload constructed
8. API call to create/update item
9. On success: redirect or stay with updated data
```

## Error Handling

### Common Errors
- **Validation errors**: API returns field-specific errors
- **Network errors**: Display connection error message
- **Permission errors**: Show access denied
- **File upload errors**: Show file-specific errors

### User Feedback
- **Toast notifications**: Success/error messages
- **Inline validation**: Form field errors
- **Loading states**: Buttons and form during submission
- **Confirmation dialogs**: For destructive actions

## Performance Considerations

### Optimization Strategies
- **Debounced search**: Prevent API flooding
- **React Query caching**: Cache item data
- **Memoized field renderers**: Prevent unnecessary re-renders
- **Lazy image loading**: For image previews

### Current Implementation
- **Debounced search**: 300ms delay
- **Pagination**: 15 items per page
- **Loading states**: Skeleton loaders
- **Empty states**: User-friendly messages

## Testing Strategy

### Unit Tests
- **Table rendering**: Test with various data sets
- **Field renderers**: Test each field type
- **Form validation**: Test validation logic
- **File handling**: Test upload and deletion

### Integration Tests
- **Item CRUD**: Create, read, update, delete items
- **Search functionality**: Test search with various inputs
- **Pagination**: Test page navigation
- **Bulk delete**: Test selection and deletion

### E2E Tests
- **Cypress**: Full item management workflow
- **Playwright**: Cross-browser testing

## Future Enhancements

### Feature Improvements
- **Advanced search**: Filter by field values
- **Bulk edit**: Edit multiple items at once
- **Import/Export**: CSV, JSON import/export
- **Version history**: Item version tracking
- **Activity log**: Show item change history

### User Experience
- **Inline editing**: Edit items directly in table
- **Quick actions**: Hover actions on table rows
- **Saved searches**: Bookmark frequent searches
- **Data visualization**: Charts and graphs for item data
- **Print view**: Printer-friendly item views

### Performance
- **Virtualized table**: Handle thousands of items
- **Web Workers**: Heavy data processing
- **Incremental loading**: Infinite scroll
- **Optimistic updates**: Instant UI feedback

### Advanced Features
- **Computed fields**: Auto-calculated values
- **Workflows**: Status transitions and approvals
- **Permissions**: Row-level security
- **Relationships**: Nested item editing
- **Audit trail**: Full change tracking

## Key Files Reference

### Main Files
- `src/app/admin/(dashboard)/content/[collection]/page.tsx` - Item list
- `src/app/admin/(dashboard)/content/[collection]/[id]/page.tsx` - Item form
- `src/components/collections/DataModelList.tsx` - Item table

### Supporting Files
- `src/lib/api/items.ts` - Items API client
- `src/lib/query/hooks/items.ts` - React Query hooks for items
- `src/features/items/components/ItemsTable/` - Table components
- `src/features/items/components/ItemForm/` - Form components
- `src/features/items/components/ItemForm/fields/` - Field renderers

## Common Issues & Solutions

### Issue: Form not saving
**Solution**: Check API endpoint, payload structure, network errors

### Issue: Search not working
**Solution**: Verify API search parameter, debounce timing, error handling

### Issue: File uploads failing
**Solution**: Check file size limits, type validation, API endpoint

### Issue: Relationships not displaying
**Solution**: Verify relationship configuration, API data format

### Issue: Table not updating after save
**Solution**: Check React Query refetching, cache invalidation

## Best Practices

### Form Handling
- **Controlled components**: All inputs controlled by state
- **Validation**: Client-side first, server-side final
- **Feedback**: Loading states, success/error messages
- **Accessibility**: Proper labels, keyboard navigation

### API Integration
- **Error handling**: Graceful degradation
- **Loading states**: Skeleton loaders, spinners
- **Caching**: React Query for performance
- **Optimistic updates**: (Optional) Instant feedback

### Performance
- **Debounce expensive operations**: Search, auto-save
- **Memoize expensive calculations**: UseMemo, useCallback
- **Lazy load heavy components**: Dynamic imports
- **Virtualize large lists**: For large datasets

## Summary
The content management system provides a robust interface for managing items within collections. It supports various field types, file uploads, relationships, and bulk operations. The system is built with performance and user experience in mind, using React Query for data fetching and Zustand for state management.