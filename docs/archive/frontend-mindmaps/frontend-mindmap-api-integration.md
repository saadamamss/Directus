# API Structure & Integration Mind Map

## Overview
The frontend communicates with a backend API to perform CRUD operations, authentication, and file management. The API follows RESTful principles with JSON payloads and authentication via Bearer tokens.

## API Base URL
- **Development**: `http://localhost:3001/api` (assumed)
- **Production**: `https://api.dataforge.com/api` (assumed)
- **Base path**: `/api`

## Authentication

### Login Endpoint
- **Method**: POST
- **Path**: `/auth/login`
- **Headers**: `Content-Type: application/json`
- **Body**:
  ```json
  {
    "email": "user@example.com",
    "password": "password123"
  }
  ```
- **Success Response**:
  ```json
  {
    "user": {
      "id": "123",
      "email": "user@example.com",
      "name": "John Doe",
      "roles": ["admin"]
    },
    "token": "eyJhbGciOiJIUzI1NiIs..."
  }
  ```
- **Error Responses**:
  - 400: Invalid email or password
  - 429: Too many requests (rate limiting)
  - 500: Server error

### Token Management
- **Storage**: `localStorage.getItem('token')` (assumed)
- **Header**: `Authorization: Bearer <token>`
- **Refresh**: (Not implemented) Should have refresh token mechanism

## Collections API

### List Collections
- **Method**: GET
- **Path**: `/collections`
- **Query Params**: `?page=1&limit=20`
- **Response**:
  ```json
  {
    "collections": [
      {
        "meta": {
          "id": 1,
          "name": "products",
          "createdAt": "2024-01-01T00:00:00Z"
        }
      }
    ],
    "total": 100,
    "page": 1,
    "limit": 20
  }
  ```

### Create Collection
- **Method**: POST
- **Path**: `/collections`
- **Headers**: `Authorization: Bearer <token>`
- **Body**:
  ```json
  {
    "name": "products"
  }
  ```
- **Response**: Collection object with ID

### Get Collection
- **Method**: GET
- **Path**: `/collections/:id`
- **Response**: Collection details

### Update Collection
- **Method**: PUT
- **Path**: `/collections/:id`
- **Body**: Partial collection update

### Delete Collection
- **Method**: DELETE
- **Path**: `/collections/:id`
- **Response**: Success/failure indicator

## Fields API

### List Fields
- **Method**: GET
- **Path**: `/fields?collectionId=:collectionId`
- **Response**:
  ```json
  {
    "fields": [
      {
        "meta": {
          "id": 1,
          "collectionId": 1,
          "name": "title",
          "label": "Title",
          "type": "TEXT",
          "sortOrder": 1,
          "width": "full",
          "hidden": false,
          "readonly": false,
          "interface": "text"
        },
        "schema": {
          "defaultValue": "",
          "maxLength": 255,
          "required": false
        }
      }
    ]
  }
  ```

### Create Field
- **Method**: POST
- **Path**: `/fields`
- **Headers**: `Authorization: Bearer <token>`
- **Body**: Field configuration object
- **Response**: Created field with ID

### Update Field
- **Method**: PUT
- **Path**: `/fields/:id`
- **Body**: Partial field update
- **Response**: Updated field

### Delete Field
- **Method**: DELETE
- **Path**: `/fields/:id`
- **Response**: Success/failure

### Reorder Fields
- **Method**: POST
- **Path**: `/fields/reorder`
- **Body**: Array of field IDs with new sort orders
- **Response**: Updated field order

## Items API

### List Items
- **Method**: GET
- **Path**: `/items/:collectionName`
- **Query Params**: `?page=1&limit=15&search=:search`
- **Response**:
  ```json
  {
    "items": [
      {
        "id": 1,
        "title": "Product 1",
        "price": 19.99,
        "createdAt": "2024-01-01T00:00:00Z"
      }
    ],
    "total": 100,
    "totalPages": 7,
    "page": 1,
    "limit": 15
  }
  ```

### Get Item
- **Method**: GET
- **Path**: `/items/:collectionName/:id`
- **Response**: Item object with all fields

### Create Item
- **Method**: POST
- **Path**: `/items/:collectionName`
- **Headers**: `Authorization: Bearer <token>`
- **Body**: Item data object
- **Response**: Created item with ID

### Update Item
- **Method**: PUT
- **Path**: `/items/:collectionName/:id`
- **Body**: Partial item update
- **Response**: Updated item

### Delete Items (Bulk)
- **Method**: DELETE
- **Path**: `/items/:collectionName`
- **Body**: Array of item IDs to delete
- **Response**: Success/failure indicator

## Folders & Files API

### Folders

#### Get Folder Tree
- **Method**: GET
- **Path**: `/folders/tree`
- **Response**: Nested folder structure

#### Get Folder Files
- **Method**: GET
- **Path**: `/folders/:id/files`
- **Response**: List of files in folder

#### Create Folder
- **Method**: POST
- **Path**: `/folders`
- **Body**: `{ "name": "New Folder" }`
- **Response**: Created folder

#### Delete Folder
- **Method**: DELETE
- **Path**: `/folders/:id`
- **Response**: Success/failure

### Files

#### Upload File
- **Method**: POST
- **Path**: `/upload`
- **Headers**: `Authorization: Bearer <token>`, `Content-Type: multipart/form-data`
- **Body**: `FormData` with file field
- **Response**: Uploaded file info

#### Get File Info
- **Method**: GET
- **Path**: `/files/:id`
- **Response**: File metadata

#### Download File
- **Method**: GET
- **Path**: `/files/:id/download`
- **Response**: File binary stream

#### Delete File
- **Method**: DELETE
- **Path**: `/files/:id`
- **Response**: Success/failure

## React Query Integration

### Custom Hooks
```typescript
// Collections
const useCollections = () => {
  return useQuery('collections', fetchCollections);
};

// Fields
const useFields = (collectionId: number) => {
  return useQuery(['fields', collectionId], () => fetchFields(collectionId), {
    enabled: !!collectionId,
  });
};

// Items
const useItems = (collectionName: string, options?: { page?: number; limit?: number; search?: string }) => {
  return useQuery(['items', collectionName, options], () => fetchItems(collectionName, options));
};

// Mutations
const useCreateItem = (collectionName: string) => {
  return useMutation((payload: any) => createItem(collectionName, payload));
};
```

### Query Keys
```typescript
// Collections
['collections']

// Fields
['fields', collectionId]

// Items
['items', collectionName, { page, limit, search }]

// Single item
['item', collectionName, id]
```

### Configuration
```typescript
// Default query options
{
  staleTime: 5 * 60 * 1000, // 5 minutes
  cacheTime: 10 * 60 * 1000, // 10 minutes
  retry: 1, // Retry once on failure
}

// Mutation options
{
  onSuccess: () => {
    queryClient.invalidateQueries(['items', collectionName]);
  },
  onError: () => {
    // Show error message
  },
}
```

## Error Handling

### API Error Structure
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      {
        "field": "email",
        "message": "Invalid email format"
      }
    ]
  }
}
```

### Error Types
- **400 Bad Request**: Invalid input, validation errors
- **401 Unauthorized**: Missing or invalid token
- **403 Forbidden**: Insufficient permissions
- **404 Not Found**: Resource doesn't exist
- **429 Too Many Requests**: Rate limiting
- **500 Internal Server Error**: Server-side error
- **503 Service Unavailable**: Maintenance or overload

### Frontend Error Handling
```typescript
const handleError = (error: any) => {
  if (error.response) {
    // Server responded with error status
    const { code, message, details } = error.response.data.error;
    
    switch (code) {
      case 'VALIDATION_ERROR':
        // Show field-specific errors
        details.forEach((d: any) => showFieldError(d.field, d.message));
        break;
      case 'PERMISSION_DENIED':
        // Redirect to login or show access denied
        break;
      default:
        // Show generic error
        showToast(message, 'error');
    }
  } else if (error.request) {
    // Network error
    showToast('Network error. Please check your connection.', 'error');
  } else {
    // Something else happened
    console.error('Error:', error);
    showToast('Unexpected error occurred.', 'error');
  }
};
```

## Authentication Flow

### Login Flow
```typescript
const login = async (email: string, password: string) => {
  try {
    const response = await api.post('/auth/login', { email, password });
    const { user, token } = response.data;
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    return user;
  } catch (error) {
    throw error;
  }
};
```

### Token Refresh (Not Implemented)
```typescript
// Should be implemented for better security
const refreshToken = async () => {
  try {
    const response = await api.post('/auth/refresh', {
      refreshToken: localStorage.getItem('refreshToken'),
    });
    const { token } = response.data;
    localStorage.setItem('token', token);
    return token;
  } catch (error) {
    // Token invalid, redirect to login
    logout();
    throw error;
  }
};
```

## Security Considerations

### Current Implementation
- **HTTPS**: Required in production
- **Bearer tokens**: Stored in localStorage (vulnerable to XSS)
- **CORS**: Should be configured on server
- **Rate limiting**: Should be implemented server-side

### Security Improvements Needed
- **HttpOnly cookies**: Store tokens in cookies instead of localStorage
- **CSRF protection**: Anti-CSRF tokens for state-changing operations
- **Content Security Policy**: Prevent XSS attacks
- **Input validation**: Validate all user inputs
- **Output encoding**: Encode output to prevent XSS
- **SQL injection prevention**: Use parameterized queries
- **Audit logging**: Track sensitive operations

## Performance Optimization

### API Performance
- **Pagination**: All list endpoints support pagination
- **Caching**: React Query caches responses
- **Debouncing**: Search inputs debounced
- **Lazy loading**: Data loaded on demand
- **Selective updates**: Only refetch changed data

### Optimization Strategies
```typescript
// Use staleTime for frequently accessed data
const useCollections = () => {
  return useQuery('collections', fetchCollections, {
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
};

// Invalidate queries after mutations
const mutation = useMutation(createItem, {
  onSuccess: () => {
    queryClient.invalidateQueries(['items', collectionName]);
  },
});
```

## Testing API Integration

### Unit Tests
```typescript
// Test API client
test('API returns collections', async () => {
  const mockData = { collections: [] };
  axios.get.mockResolvedValue({ data: mockData });
  
  const result = await fetchCollections();
  expect(result).toEqual(mockData);
});

// Test error handling
test('API handles 401 errors', async () => {
  axios.get.mockRejectedValue({ response: { status: 401 } });
  
  await expect(fetchCollections()).rejects.toThrow('Unauthorized');
});
```

### Integration Tests
```typescript
// Test full flow
test('Create item and verify in list', async () => {
  // 1. Create item
  const createResponse = await api.post('/items/products', { title: 'Test' });
  const createdId = createResponse.data.id;
  
  // 2. Get items list
  const listResponse = await api.get('/items/products');
  const item = listResponse.data.items.find((i: any) => i.id === createdId);
  
  expect(item).toBeDefined();
  expect(item.title).toBe('Test');
});
```

### E2E Tests
```typescript
// Cypress test
describe('API Integration', () => {
  it('creates and displays item', () => {
    // Login
    cy.request('POST', '/api/auth/login', { email: 'test@test.com', password: 'password' })
      .its('body')
      .as('token');
    
    // Create item
    cy.request({
      method: 'POST',
      url: '/api/items/products',
      headers: { Authorization: `Bearer ${token}` },
      body: { title: 'Test Product' }
    });
    
    // Verify item appears in list
    cy.request('/api/items/products').should((response) => {
      expect(response.body.items).to.have.length.greaterThan(0);
    });
  });
});
```

## API Documentation

### Swagger/OpenAPI
- **Should be implemented** for API documentation
- **Benefits**: Interactive documentation, client SDK generation
- **Endpoints**: All routes should be documented

### Postman Collection
- **Manual testing**: Use Postman for API testing
- **Collection sharing**: Share with team members
- **Environment variables**: Manage dev/staging/prod URLs

## API Versioning

### Current State
- **No versioning**: API endpoints not versioned
- **Risk**: Breaking changes affect all clients

### Versioning Strategies
```http
// URL versioning (most common)
GET /api/v1/collections
POST /api/v1/auth/login

// Header versioning
GET /api/collections
Authorization: Bearer <token>
Accept: application/vnd.api.v1+json

// Domain versioning
GET /v1.api.dataforge.com/collections
```

### Migration Strategy
1. **Deprecation warnings**: Return warnings in responses
2. **Version negotiation**: Support multiple versions
3. **Sunset period**: Maintain old versions for 6-12 months
4. **Clear communication**: Notify users of breaking changes

## API Monitoring

### Error Tracking
- **Sentry**: Monitor API errors
- **LogRocket**: Session replay for frontend
- **Custom logging**: Track API usage and errors

### Performance Metrics
- **Response times**: Track API latency
- **Throughput**: Requests per second
- **Error rates**: Monitor error percentages
- **APM tools**: New Relic, Datadog, etc.

### Usage Analytics
- **API calls**: Track which endpoints used most
- **User behavior**: Understand how API used
- **Rate limiting**: Monitor for abuse
- **Business metrics**: Track conversion/events

## API Evolution

### Backward Compatibility
- **Never remove fields**: Mark as deprecated instead
- **Never change defaults**: Add new optional parameters
- **Use tolerant readers**: Accept old formats
- **Versioning**: When breaking changes needed

### API Design Principles
- **RESTful**: Use proper HTTP methods and status codes
- **Consistent**: Uniform response formats
- **Discoverable**: API should be self-documenting
- **HATEOAS**: (Optional) Include links for next actions

## Summary
The API integration is well-structured with proper separation of concerns, error handling, and performance optimizations. The use of React Query provides excellent caching and loading states. Security improvements and API versioning would enhance the system for production use.