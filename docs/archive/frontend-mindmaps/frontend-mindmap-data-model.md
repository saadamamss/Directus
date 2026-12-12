# Data Model Management Flow Mind Map

## Overview
The data model management system allows administrators to create collections and define fields with various types, options, and configurations. It's the core of the DataForge application.

## Main Components

### 1. **Data Model Page**
- **Location**: `/admin/settings/data-model`
- **File**: `src/app/admin/(dashboard)/settings/data-model/page.tsx`
- **Features**:
  - Collection list overview
  - Create new collection button
  - Navigation to collection settings

### 2. **Collection Settings Page**
- **Location**: `/admin/settings/data-model/[collection]`
- **File**: `src/app/admin/(dashboard)/settings/data-model/[collection]/page.tsx`
- **Features**:
  - Collection name display
  - Field list with drag-and-drop reordering
  - Field creation menu
  - Field editing drawer
  - Field deletion confirmation

### 3. **Field Type Drawer**
- **Location**: `src/features/fields/components/FieldTypeDrawer/`
- **Features**:
  - Modal/sidebar drawer for field configuration
  - Simple mode vs Advanced mode
  - Field type presets (standard, single-file, multiple-file, relationships)
  - Field-specific configuration options

### 4. **Field Types**
- **Standard Fields**:
  - Text, Textarea, Wysiwyg
  - Number (Integer, Float, Decimal, BigInt)
  - Date, DateTime
  - Boolean, Toggle
  - Dropdown, Radio buttons
  - Color picker
  - Slider

- **File Fields**:
  - Image
  - Files (single and multiple)

- **Relationship Fields**:
  - M2O (Many-to-One)
  - O2M (One-to-Many)
  - M2M (Many-to-Many)

## Data Model Flow

### **Collection Creation**
```
1. User navigates to /admin/settings/data-model
2. Clicks "Create Collection" button
3. Modal appears for collection name input
4. User enters collection name and confirms
5. API call to create collection
6. Redirect to collection settings page
```

### **Field Management**
```
1. User navigates to collection settings page
2. Views existing fields with drag handles
3. To add field:
   - Click "Create Field" button
   - Choose field type from menu
   - Configure field properties in drawer
   - Save field
4. To edit field:
   - Click on existing field card
   - Modify properties in drawer
   - Save changes
5. To reorder fields:
   - Drag field cards to new position
   - Drop to trigger reorder
   - Save order automatically
6. To delete field:
   - Click field actions menu
   - Select delete
   - Confirm deletion
```

### **Field Configuration Options**
- **Basic**:
  - Label (display name)
  - Name (database field name)
  - Type (text, number, boolean, etc.)
  - Required
  - Hidden in details
  - Width (full or half)

- **Validation**:
  - MaxLength
  - Min/Max values
  - Pattern matching
  - Unique constraint

- **Options** (for select fields):
  - Dropdown choices
  - Radio button options
  - Default value

- **Interface-specific**:
  - Image: aspect ratio, thumbnail size
  - File: max file size, allowed types
  - Relationship: related collection, display template

## API Integration

### Collections API
- **List collections**: `GET /api/collections`
- **Create collection**: `POST /api/collections`
- **Get collection**: `GET /api/collections/:id`
- **Update collection**: `PUT /api/collections/:id`
- **Delete collection**: `DELETE /api/collections/:id`

### Fields API
- **List fields**: `GET /api/fields?collectionId=:id`
- **Create field**: `POST /api/fields`
- **Update field**: `PUT /api/fields/:id`
- **Delete field**: `DELETE /api/fields/:id`
- **Reorder fields**: `POST /api/fields/reorder`

### Relationships API
- **List relations**: `GET /api/relations?collectionId=:id`
- **Create relation**: `POST /api/relations`
- **Update relation**: `PUT /api/relations/:id`
- **Delete relation**: `DELETE /api/relations/:id`

## State Management

### React Query Hooks
```typescript
useCollections()          // Fetch all collections
useFields(collectionId)   // Fetch fields for collection
useUpdateField(collectionId) // Update field mutation
useReorderFields(collectionId) // Reorder fields mutation
useDeleteField(collectionId)  // Delete field mutation
```

### Zustand Store
```typescript
useAppStore.getState().setLastSettingsRoute(route);
useAppStore.getState().setLastAccessedCollection(collection);
```

## UI Components

### Field List
- **Drag and drop**: HTML5 drag API
- **Field cards**: Display field label, name, type
- **Action menu**: Edit, hide, width toggle, delete

### Field Creation
- **Menu**: 6 field type presets
- **Drawer**: Form for field configuration
- **Advanced mode**: Full field configuration
- **Simple mode**: Quick field creation

### Field Editing
- **Drawer**: Pre-filled with existing values
- **Real-time validation**: Form validation
- **Cancel/Save**: Discard or apply changes

## Field Type Details

### Standard Fields
| Field | Options | Validation |
|-------|---------|------------|
| Text | Placeholder, multiline | MaxLength |
| Number | Decimal places, currency | Min, Max |
| Boolean | Checkbox label | None |
| Date | Date format | Min/Max date |
| Dropdown | Choices (text/value pairs) | None |
| Radio | Choices (text/value pairs) | None |
| Color | Color presets | None |
| Slider | Min, Max, Step | Min, Max |

### File Fields
| Field | Options | Validation |
|-------|---------|------------|
| Image | Thumbnail size, aspect ratio | File type, size |
| Files | Multiple selection | File types, max count, size |

### Relationship Fields
| Field | Options | Validation |
|-------|---------|------------|
| M2O | Related collection, display template | None |
| O2M | Child collection, enable create/select | None |
| M2M | Related collection, junction table | None |

## Data Flow

### **Collection Creation Flow**
```
1. User clicks "New Collection"
2. Modal opens with name input
3. User enters name and submits
4. API creates collection
5. On success: Store updates, redirect to collection settings
```

### **Field Creation Flow**
```
1. User selects field type from menu
2. Drawer opens with configuration form
3. User enters field properties
4. Form validation passes
5. API creates field
6. On success: Field list updates, drawer closes
```

### **Field Update Flow**
```
1. User clicks existing field card
2. Drawer opens with current field data
3. User modifies properties
4. Form validation passes
5. API updates field
6. On success: Field card updates, drawer closes
```

### **Field Reorder Flow**
```
1. User drags field card to new position
2. Visual feedback during drag
3. On drop: API reorders fields
4. On success: Field list updates
```

## Error Handling

### Common Errors
- **Validation errors**: API returns field-specific errors
- **Network errors**: Display connection error
- **Permission errors**: Show access denied message
- **Duplicate field names**: Validate uniqueness

### User Feedback
- **Toast notifications**: Success/error messages
- **Inline validation**: Form field errors
- **Loading states**: During API calls
- **Confirmation dialogs**: For destructive actions

## Performance Considerations

### Optimization Strategies
- **Debounced input**: For search and filters
- **Memoized field list**: Prevent unnecessary re-renders
- **Lazy loading**: Heavy components only when needed
- **Virtualization**: Large field lists

### Current Implementation
- **Real-time updates**: Field list updates immediately
- **Optimistic updates**: (Could be added) Update UI before API response
- **Caching**: React Query handles caching

## Testing Strategy

### Unit Tests
- **Field creation**: Test all field types
- **Validation logic**: Test field validators
- **Drag and drop**: Test reordering
- **Drawer behavior**: Test open/close

### Integration Tests
- **Collection CRUD**: Create, read, update, delete
- **Field CRUD**: Full field lifecycle
- **Relationship setup**: M2O, O2M, M2M
- **API integration**: Mock API responses

### E2E Tests
- **Cypress**: Full data model workflow
- **Playwright**: Cross-browser testing

## Future Enhancements

### Feature Improvements
- **Field templates**: Save and reuse field configurations
- **Bulk field operations**: Batch create/update/delete
- **Field import/export**: JSON/YAML import/export
- **Version history**: Track field changes over time
- **Field groups**: Organize fields into sections

### User Experience
- **Search/filter fields**: Find fields quickly
- **Field statistics**: Show field usage metrics
- **Validation preview**: See validation in action
- **Relationship visualization**: Graph view of relationships
- **Default values**: More sophisticated default value handling

### Performance
- **Optimistic updates**: Instant UI feedback
- **Web Workers**: Heavy validation in background
- **Incremental updates**: Partial field updates
- **Debounced saves**: Auto-save with debounce

### Advanced Features
- **Computed fields**: Fields calculated from other fields
- **Access control**: Field-level permissions
- **Localization**: Multi-language field labels
- **Audit trail**: Track who changed what and when
- **Field dependencies**: Conditional field requirements

## Key Files Reference

### Main Files
- `src/app/admin/(dashboard)/settings/data-model/page.tsx` - Collection list
- `src/app/admin/(dashboard)/settings/data-model/[collection]/page.tsx` - Field management
- `src/features/fields/components/FieldTypeDrawer/` - Field configuration UI

### Supporting Files
- `src/lib/api/fields.ts` - Field API client
- `src/lib/query/hooks/fields.ts` - React Query hooks for fields
- `src/types/api.ts` - TypeScript definitions
- `src/stores/appStore.ts` - App state management

## Common Issues & Solutions

### Issue: Field not appearing after creation
**Solution**: Check API response, field validation errors, store update

### Issue: Drag and drop not working
**Solution**: Check HTML5 drag API compatibility, event handlers

### Issue: Field validation not working
**Solution**: Verify validation rules, API validation, error display

### Issue: Drawer not closing after save
**Solution**: Check state management, API success handling

## Best Practices

### Field Naming
- **Use snake_case**: For database field names
- **Be descriptive**: Field names should be self-explanatory
- **Avoid reserved words**: Check database reserved words

### Validation Strategy
- **Client-side first**: Immediate feedback
- **Server-side validation**: Security and consistency
- **Clear error messages**: Help users correct mistakes

### Performance Tips
- **Debounce API calls**: For search and auto-save
- **Use React.memo**: For expensive component renders
- **Normalize data**: For efficient state updates

## Summary
The data model management system is comprehensive and flexible, supporting various field types and configurations. It provides a solid foundation for building data-driven applications with proper validation, relationships, and file handling.