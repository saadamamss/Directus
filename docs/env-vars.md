## Vercel (Frontend)

| Variable | Value |
|---|---|
| `API_PROXY_URL` | `https://directus-production-b548.up.railway.app` |
| `NEXT_PUBLIC_API_URL` | `/api/v1` |

## Railway (Backend)

| Variable | Value |
|---|---|
| `ASPNETCORE_ENVIRONMENT` | `Production` |
| `ConnectionStrings__DefaultConnection` | `Host=zephyr.proxy.rlwy.net;Port=19092;Database=railway;Username=postgres;Password=<SET_DB_PASSWORD>` |
| `JwtSettings__Secret` | `<SET_JWT_SECRET>` |
| `JwtSettings__Issuer` | `DataForge` |
| `JwtSettings__Audience` | `DataForge` |
| `CorsSettings__AllowedOrigins` | `https://directus-front-theta.vercel.app` |
| `App__FrontendUrl` | `https://directus-front-theta.vercel.app` |
