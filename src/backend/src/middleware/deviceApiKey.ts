import { Request, Response, NextFunction } from 'express';
import { Device } from '../models/Device';

/**
 * Middleware that authenticates devices by API key (query param ?key=<apiKey>).
 * Supports talkkonnect format: ?key=<apiKey>/<macAddress>.xml
 * When MAC address is present, it is saved to the device record.
 */
export async function authenticateDeviceApiKey(req: Request, res: Response, next: NextFunction): Promise<void> {
  const rawKey = req.query.key as string;

  if (!rawKey) {
    res.status(401).json({
      success: false,
      error: { message: 'API key required. Pass ?key=<apiKey>', code: 'API_KEY_REQUIRED' },
    });
    return;
  }

  // Parse: key=<apiKey>/<macAddress>.xml or key=<apiKey>
  let apiKey = rawKey;
  let macAddress: string | null = null;

  const slashIndex = rawKey.indexOf('/');
  if (slashIndex !== -1) {
    apiKey = rawKey.substring(0, slashIndex);
    const macPart = rawKey.substring(slashIndex + 1); // e.g. "d83add38e579.xml"
    macAddress = macPart.replace(/\.xml$/i, '').toLowerCase();
  }

  const device = await Device.findOne({ apiKey, _id: req.params.deviceId });

  if (!device) {
    res.status(403).json({
      success: false,
      error: { message: 'Invalid API key or device not found', code: 'INVALID_API_KEY' },
    });
    return;
  }

  // Auto-save MAC address from the request
  if (macAddress && macAddress !== device.macAddress) {
    // Format MAC with colons if it's 12 hex chars: d83add38e579 -> D8:3A:DD:38:E5:79
    const formatted = macAddress.length === 12
      ? macAddress.replace(/(.{2})/g, '$1:').slice(0, -1).toUpperCase()
      : macAddress;
    device.macAddress = formatted;
    await device.save();
  }

  next();
}
