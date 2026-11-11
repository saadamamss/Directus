FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY . .
RUN dotnet restore src/Hosts/DataForge.Api/DataForge.Api.csproj
RUN dotnet publish src/Hosts/DataForge.Api/DataForge.Api.csproj -c Release -o /app

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app
COPY --from=build /app .
ENTRYPOINT ["dotnet", "DataForge.Api.dll"]
