FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY daasrule.api.csproj .
RUN dotnet restore daasrule.api.csproj

COPY . .
RUN dotnet publish daasrule.api.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

# Needed for the HEALTHCHECK below; the base image has no HTTP client tooling installed.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

# Uploaded files default to a relative "Uploads" path (FileStorage:RootPath) - mount a
# volume here in production so they survive container restarts/redeploys.
RUN mkdir -p /app/Uploads /app/keys

COPY --from=build /app .

# Run as the non-root user baked into the aspnet base image instead of root.
RUN chown -R app:app /app
USER app

ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD curl -f http://localhost:8080/health || exit 1

ENTRYPOINT ["dotnet", "daasrule.api.dll"]
