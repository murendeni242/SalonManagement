namespace Salon.Domain.Interfaces;

/// <summary>
/// The salon the current request is working for.
/// Resolved on the server (from the login token, or the salon slug on
/// public pages). Never taken from a value the client sends.
/// </summary>
public interface ITenantContext
{
    /// <summary>Null when no tenant could be resolved for this request.</summary>
    int? TenantId { get; }
}