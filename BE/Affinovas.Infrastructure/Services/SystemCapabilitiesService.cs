using Microsoft.Extensions.Configuration;
using Affinovas.Application.Common.Interfaces;

namespace Affinovas.Infrastructure.Services;

public class SystemCapabilitiesService : ISystemCapabilitiesService
{
    private readonly IConfiguration _configuration;

    public SystemCapabilitiesService(IConfiguration configuration)
    {
        _configuration = configuration;
    }

    public SystemCapabilitiesDto GetCapabilities()
    {
        var missingSms = new List<string>();
        if (string.IsNullOrWhiteSpace(_configuration["SmsGateway:Provider"])) missingSms.Add("SmsGateway:Provider");
        if (string.IsNullOrWhiteSpace(_configuration["SmsGateway:ApiKey"])) missingSms.Add("SmsGateway:ApiKey");
        if (string.IsNullOrWhiteSpace(_configuration["SmsGateway:SenderId"])) missingSms.Add("SmsGateway:SenderId");

        var missingPayout = new List<string>();
        if (string.IsNullOrWhiteSpace(_configuration["PayoutGateway:Provider"])) missingPayout.Add("PayoutGateway:Provider");
        if (string.IsNullOrWhiteSpace(_configuration["PayoutGateway:ApiKey"])) missingPayout.Add("PayoutGateway:ApiKey");
        if (string.IsNullOrWhiteSpace(_configuration["PayoutGateway:ApiSecret"])) missingPayout.Add("PayoutGateway:ApiSecret");
        if (string.IsNullOrWhiteSpace(_configuration["PayoutGateway:SourceAccount"])) missingPayout.Add("PayoutGateway:SourceAccount");
        if (string.IsNullOrWhiteSpace(_configuration["PayoutGateway:WebhookSecret"])) missingPayout.Add("PayoutGateway:WebhookSecret");

        return new SystemCapabilitiesDto(
            SmsDeliveryConfigured: missingSms.Count == 0,
            PayoutConfirmationConfigured: missingPayout.Count == 0,
            MissingSmsConfig: missingSms,
            MissingPayoutConfig: missingPayout
        );
    }
}
