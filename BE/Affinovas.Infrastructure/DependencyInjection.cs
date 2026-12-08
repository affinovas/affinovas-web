using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Affinovas.Application.Common.Interfaces;
using Affinovas.Infrastructure.Authentication;
using Affinovas.Infrastructure.Data;
using Affinovas.Infrastructure.Services;

namespace Affinovas.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.Configure<JwtSettings>(configuration.GetSection(JwtSettings.SectionName));

        services.AddSingleton<ISqlConnectionFactory, SqliteConnectionFactory>();
        services.AddSingleton<SqliteDbInitializer>();
        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<IColonyMatrixService, ColonyMatrixService>();
        services.AddSingleton<ISystemCapabilitiesService, SystemCapabilitiesService>();
        services.AddSingleton<IJwtTokenGenerator, JwtTokenGenerator>();
        services.AddSingleton<IPasswordHasher, PasswordHasher>();

        return services;
    }
}
