using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace daamtavre.api.Hubs;

/// <summary>Push channel for asset scan status changes. Clients only receive messages
/// (via Clients.User(...) from AssetScanService) - there are no client-callable methods.</summary>
[Authorize]
public class UploadStatusHub : Hub
{
}
