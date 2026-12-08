namespace Affinovas.Application.Common.Interfaces;

public interface ISystemCapabilitiesService
{
    SystemCapabilitiesDto GetCapabilities();
}

public record SystemCapabilitiesDto(
    bool SmsDeliveryConfigured,
    bool PayoutConfirmationConfigured,
    IReadOnlyList<string> MissingSmsConfig,
    IReadOnlyList<string> MissingPayoutConfig
);
