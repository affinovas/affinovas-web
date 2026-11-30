# Build Stage
FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
WORKDIR /src

# Copy project files and restore
COPY ["Affinovas.Domain/Affinovas.Domain.csproj", "Affinovas.Domain/"]
COPY ["Affinovas.Application/Affinovas.Application.csproj", "Affinovas.Application/"]
COPY ["Affinovas.Infrastructure/Affinovas.Infrastructure.csproj", "Affinovas.Infrastructure/"]
COPY ["Affinovas.Api/Affinovas.Api.csproj", "Affinovas.Api/"]

RUN dotnet restore "Affinovas.Api/Affinovas.Api.csproj"

# Copy remaining source code and publish
COPY . .
WORKDIR "/src/Affinovas.Api"
RUN dotnet publish "Affinovas.Api.csproj" -c Release -o /app/publish /p:UseAppHost=false

# Runtime Stage
FROM mcr.microsoft.com/dotnet/aspnet:9.0 AS final
WORKDIR /app
EXPOSE 5267
ENV ASPNETCORE_URLS=http://+:5267
ENV ASPNETCORE_ENVIRONMENT=Production

COPY --from=build /app/publish .

# Persistent storage volume for SQLite database
VOLUME /app/data

ENTRYPOINT ["dotnet", "Affinovas.Api.dll"]
