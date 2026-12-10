using System.Text.RegularExpressions;
using Salon.Domain.Common;

namespace Salon.Domain.Entities;

/// <summary>
/// A salon business using the platform. Every tenant-owned record
/// carries this tenant's Id.
/// </summary>
public class Tenant
{
    public int Id { get; private set; }

    /// <summary>Display name, e.g. "Glow Hair Studio".</summary>
    public string Name { get; private set; } = default!;

    /// <summary>URL-safe unique name used on public pages, e.g. "glow-hair-studio".</summary>
    public string Slug { get; private set; } = default!;

    public bool IsActive { get; private set; } = true;

    public DateTime CreatedAt { get; private set; } = DateTime.UtcNow;

    protected Tenant() { }

    public Tenant(string name, string slug)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new DomainException("Business name is required.");

        slug = slug?.Trim().ToLowerInvariant() ?? "";
        if (!Regex.IsMatch(slug, "^[a-z0-9]+(-[a-z0-9]+)*$"))
            throw new DomainException("Slug may only contain lowercase letters, numbers and single hyphens.");

        Name = name.Trim();
        Slug = slug;
    }

    public void Deactivate() => IsActive = false;
    public void Activate() => IsActive = true;
}