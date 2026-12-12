# File Management Flow Mind Map

## Overview
The file management system provides a library for storing and managing files (images, documents, etc.) that can be associated with items through file fields. It includes folder organization and file preview capabilities.

## Main Components

### 1. **File Library Page**
- **Location**: `/admin/files`
- **File**: `src/app/admin/(dashboard)/files/page.tsx`
- **Features**:
  - Folder tree navigation
  - File grid display
  - File upload button
  - File preview
  - File actions (download, delete, replace)

### 2. **Folder Tree**
- **Location**: `src/components/layout/MenuSidebar.tsx` (embedded)
- **File**: `src/features/files/components/FolderTreeSidebar.tsx` (assumed)
- **Features**:
  - Expandable folder hierarchy
  - Current folder highlighting
  - Navigation links
  - Lazy loading (if needed)

### 3. **File Library Drawer**
- **Location**: `src/components/files/FileLibraryDrawer.tsx`
- **Features**:
  - Modal for selecting files from library
  - File grid with previews
  - Search/filter (if implemented)
  - File selection
  - Close button

## File Management Flow

### **Folder Navigation**
```
1. User navigates to /admin/files
2. Sidebar displays folder tree
3. User clicks folder in sidebar
4. URL updates with folder query parameter
5. File grid displays files in selected folder
6. Subfolders can be expanded/collapsed
```

### **File Upload**
```
1. User clicks "Upload" button
2. File input opens (hidden input)
3. User selects files
4. Files uploaded to server
5. On success: Files appear in current folder
6. Upload progress (if implemented)
```

### **File Selection from Library**
```
1. User opens file library drawer
   - From item form (image/files field)
   - From field configuration (if needed)
2. Drawer displays file grid
3. User clicks file to select
4. Drawer closes with selected file
5. File associated with field
```

### **File Actions**
```
1. Preview:
   - Click file in grid
   - Open preview modal (if implemented)
   - Show image/file details

2. Download:
   - Click download button
   - Trigger file download
   - Show download progress (if needed)

3. Delete:
   - Click delete button
   - Confirm deletion
   - Remove file from library
   - Update file grid

4. Replace:
   - Click replace button
   - Select new file
   - Upload replaces existing file
   - Update file preview
```

## API Integration

### Folders API
- **Get folder tree**: `GET /api/folders/tree`
- **Get folder contents**: `GET /api/folders/:id/files`
- **Create folder**: `POST /api/folders`
- **Update folder**: `PUT /api/folders/:id`
- **Delete folder**: `DELETE /api/folders/:id`

### Files API
- **Upload file**: `POST /api/upload` (multipart/form-data)
- **Get file info**: `GET /api/files/:id`
- **Get file preview**: `GET /api/files/:id/preview`
- **Update file**: `PUT /api/files/:id`
- **Delete file**: `DELETE /api/files/:id`
- **Download file**: `GET /api/files/:id/download`

## State Management

### React Query Hooks
```typescript
useFolderTree()           // Fetch folder hierarchy
useFiles(folderId)        // Fetch files in folder
useUploadFile()           // Upload mutation
useDeleteFile()           // Delete mutation
```

### Local State
```typescript
const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
const [files, setFiles] = useState<FileInfo[]>([]);
const [uploading, setUploading] = useState<boolean>(false);
```

## UI Components

### Folder Tree
- **FolderTreeItem**: Recursive component for folder hierarchy
- **FolderIcon**: Visual indicator for folders
- **Chevron**: Expand/collapse indicator
- **Active state**: Highlight current folder

### File Grid
- **FileCard**: Individual file display
- **FilePreview**: Image preview thumbnail
- **FileName**: Display name with truncation
- **FileActions**: Buttons for download, delete, replace
- **FileSize**: Human-readable file size

### Modals/Drawers
- **FileLibraryDrawer**: Select files from library
- **ConfirmDialog**: Confirm file deletion
- **PreviewModal**: View file details

## Data Flow

### **Folder Tree Loading**
```
1. File page loads
2. useFolderTree hook called
3. API fetches folder tree
4. Tree stored in React Query cache
5. Sidebar renders folder hierarchy
6. Subfolders loaded recursively
```

### **File Upload Flow**
```
1. User selects files via hidden input
2. Upload mutation triggered
3. API uploads files (multipart/form-data)
4. On success: File info returned
5. File added to local files state
6. UI updates to show new file
```

### **File Selection Flow**
```
1. FileLibraryDrawer opens
2. Fetch files for current folder
3. Display file grid
4. User clicks file
5. File ID passed to calling component
6. Drawer closes
7. File associated with field
```

## Error Handling

### Common Errors
- **Upload errors**: File too large, invalid type, network failure
- **Permission errors**: Insufficient access rights
- **API errors**: Server errors, rate limiting
- **Validation errors**: File type or size validation

### User Feedback
- **Toast notifications**: Success/error messages
- **Inline errors**: File-specific error messages
- **Loading indicators**: Upload progress
- **Confirmation dialogs**: For destructive actions

## Performance Considerations

### Optimization Strategies
- **Lazy loading**: Folders and files loaded on demand
- **Pagination**: File grid pagination (if needed)
- **Image thumbnails**: Generated on server
- **Caching**: React Query for folder/file data
- **Debounced uploads**: Batch multiple files

### Current Implementation
- **Folder tree**: Loaded once on page load
- **File grid**: Loaded per folder
- **Image previews**: Thumbnail URLs used
- **Upload progress**: Basic loading state

## Testing Strategy

### Unit Tests
- **Folder tree rendering**: Test recursive component
- **File card rendering**: Test with various file types
- **Upload handling**: Test file selection and upload
- **Error handling**: Test different error scenarios

### Integration Tests
- **Folder navigation**: Click through folder tree
- **File upload**: End-to-end upload flow
- **File selection**: Select files from library
- **File deletion**: Delete and verify removal

### E2E Tests
- **Cypress**: Full file management workflow
- **Playwright**: Cross-browser testing

## Future Enhancements

### Feature Improvements
- **File search**: Search by filename, type, date
- **File tagging**: Organize files with tags
- **Bulk operations**: Delete, move multiple files
- **File versioning**: Keep file history
- **File sharing**: Share files via links
- **File previews**: Preview documents, videos, etc.

### User Experience
- **Drag and drop upload**: Native file drag support
- **Upload progress bar**: Show upload percentage
- **File sorting**: Sort by name, date, size
- **Grid vs list view**: Toggle display mode
- **Quick preview**: Hover preview of images
- **Recently used**: Show recently accessed files

### Performance
- **Virtualized grid**: Handle thousands of files
- **Web Workers**: Thumbnail generation
- **CDN integration**: Faster file delivery
- **File compression**: Optimize storage

### Advanced Features
- **File analytics**: Track file usage
- **Access logs**: Who downloaded what
- **Storage quotas**: Limit user storage
- **File conversions**: Auto-convert file formats
- **Metadata extraction**: Read file metadata

## Key Files Reference

### Main Files
- `src/app/admin/(dashboard)/files/page.tsx` - File library main page
- `src/components/files/FileLibraryDrawer.tsx` - File selection drawer
- `src/components/layout/MenuSidebar.tsx` - Sidebar with folder tree

### Supporting Files
- `src/lib/api/folders.ts` - Folder API client
- `src/lib/api/upload.ts` - File upload API
- `src/lib/query/hooks/folders.ts` - React Query hooks for folders
- `src/lib/query/hooks/files.ts` - React Query hooks for files
- `src/features/files/components/FolderTree/` - Folder tree components

## Common Issues & Solutions

### Issue: Folders not loading
**Solution**: Check API endpoint, network connectivity, error handling

### Issue: Uploads failing
**Solution**: Verify file size/type validation, API endpoint, server configuration

### Issue: File selection not working
**Solution**: Check drawer state, file data format, API response

### Issue: Images not previewing
**Solution**: Verify image URLs, preview endpoint, CORS settings

### Issue: Delete not removing files
**Solution**: Check delete API, cache invalidation, UI update

## Best Practices

### File Organization
- **Folder structure**: Keep organized with meaningful names
- **File naming**: Use consistent, descriptive names
- **File types**: Restrict to allowed types
- **Storage limits**: Implement quotas if needed

### Upload Handling
- **File validation**: Validate type, size, dimensions
- **Progress feedback**: Show upload progress
- **Error recovery**: Handle upload failures gracefully
- **Security**: Scan for viruses, sanitize filenames

### Performance
- **Thumbnails**: Generate on upload, cache aggressively
- **Lazy loading**: Load images only when visible
- **CDN**: Serve static files from CDN
- **Compression**: Optimize image sizes

## Summary
The file management system provides essential file storage and organization capabilities. It integrates with item forms through file fields and supports folder-based organization. The system is functional but has room for user experience and performance improvements.