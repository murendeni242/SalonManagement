namespace Salon.Domain.Interfaces;

/// <summary>
/// Marks an entity as owned by one salon (tenant).
/// The database context sets TenantId automatically on save,
/// so handlers never set it themselves.
/// </summary>
public interface ITenantEntity
{
    int TenantId { get; }
}