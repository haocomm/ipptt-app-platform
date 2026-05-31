import { Router, Request, Response } from 'express';
import passport from 'passport';
import axios from 'axios';
import { Manager } from '../models/Manager';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken, JwtPayload } from '../utils/jwt';
import { authenticate } from '../middleware/auth';
import { config } from '../config';
import { logger } from '../utils/logger';
import { eventLogService } from '../services/EventLogService';

const router: ReturnType<typeof Router> = Router();

// Helper: generate tokens and save refresh token to DB
async function issueTokens(manager: { _id: any; email: string; role: string }) {
  const payload: JwtPayload = {
    id: manager._id.toString(),
    email: manager.email,
    role: manager.role,
  };

  const accessToken = generateAccessToken(payload);
  const refreshToken = generateRefreshToken(payload);

  await Manager.findByIdAndUpdate(manager._id, { refreshToken });

  return { accessToken, refreshToken };
}

// Helper: redirect to frontend with tokens
function redirectWithTokens(res: Response, accessToken: string, refreshToken: string) {
  const params = new URLSearchParams({ accessToken, refreshToken });
  res.redirect(`${config.clientUrl}/login/callback?${params.toString()}`);
}

// ======================
// Google OAuth
// ======================
router.get(
  '/google',
  passport.authenticate('google', { scope: ['profile', 'email'], session: false })
);

router.get(
  '/google/callback',
  passport.authenticate('google', { session: false, failureRedirect: `${config.clientUrl}/login?error=google_failed` }),
  async (req: Request, res: Response) => {
    try {
      const manager = req.user as any;
      const { accessToken, refreshToken } = await issueTokens(manager);
      await eventLogService.logEvent({
        eventType: 'auth.login',
        actorId: manager._id.toString(),
        actorType: 'manager',
        details: { provider: 'google', email: manager.email },
      });
      redirectWithTokens(res, accessToken, refreshToken);
    } catch (error) {
      logger.error('Google callback error:', error);
      res.redirect(`${config.clientUrl}/login?error=auth_failed`);
    }
  }
);

// ======================
// Azure AD OAuth
// ======================
router.get(
  '/azure',
  passport.authenticate('azuread-openidconnect', { session: false })
);

router.get(
  '/azure/callback',
  passport.authenticate('azuread-openidconnect', { session: false, failureRedirect: `${config.clientUrl}/login?error=azure_failed` }),
  async (req: Request, res: Response) => {
    try {
      const manager = req.user as any;
      const { accessToken, refreshToken } = await issueTokens(manager);
      await eventLogService.logEvent({
        eventType: 'auth.login',
        actorId: manager._id.toString(),
        actorType: 'manager',
        details: { provider: 'azure', email: manager.email },
      });
      redirectWithTokens(res, accessToken, refreshToken);
    } catch (error) {
      logger.error('Azure callback error:', error);
      res.redirect(`${config.clientUrl}/login?error=auth_failed`);
    }
  }
);

// ======================
// LINE OAuth (Manual Flow)
// ======================
router.get('/line', (_req: Request, res: Response) => {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: config.oauth.line.channelId,
    redirect_uri: `${config.clientUrl}/api/auth/line/callback`,
    scope: 'profile openid email',
    state: Buffer.from(Date.now().toString()).toString('base64'),
  });
  res.redirect(`https://access.line.me/oauth2/v2.1/authorize?${params.toString()}`);
});

router.get('/line/callback', async (req: Request, res: Response) => {
  try {
    const { code } = req.query;
    if (!code) {
      res.redirect(`${config.clientUrl}/login?error=line_no_code`);
      return;
    }

    // Exchange code for access token
    const tokenResponse = await axios.post(
      'https://api.line.me/oauth2/v2.1/token',
      new URLSearchParams({
        grant_type: 'authorization_code',
        code: code as string,
        redirect_uri: `${config.clientUrl}/api/auth/line/callback`,
        client_id: config.oauth.line.channelId,
        client_secret: config.oauth.line.channelSecret,
      }),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
    );

    const lineAccessToken = tokenResponse.data.access_token;

    // Get user profile
    const profileResponse = await axios.get('https://api.line.me/v2/profile', {
      headers: { Authorization: `Bearer ${lineAccessToken}` },
    });

    const profile = profileResponse.data;

    // Get email from ID token if available
    let email = '';
    if (tokenResponse.data.id_token) {
      try {
        const verifyResponse = await axios.post(
          'https://api.line.me/oauth2/v2.1/verify',
          new URLSearchParams({
            id_token: tokenResponse.data.id_token,
            client_id: config.oauth.line.channelId,
          }),
          { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
        );
        email = verifyResponse.data.email || '';
      } catch {
        // Email scope might not be available
      }
    }

    // Find or create manager
    let manager = await Manager.findOne({ oauthProvider: 'line', oauthId: profile.userId });

    if (!manager) {
      const managerCount = await Manager.countDocuments();
      const isFirstUser = managerCount === 0;
      manager = await Manager.create({
        email: email || `line_${profile.userId}@placeholder.local`,
        name: profile.displayName,
        avatarUrl: profile.pictureUrl,
        oauthProvider: 'line',
        oauthId: profile.userId,
        role: isFirstUser ? 'admin' : 'user',
        status: isFirstUser ? 'approved' : 'pending',
      });
      logger.info(`New LINE manager created: ${profile.displayName}, status: ${isFirstUser ? 'approved' : 'pending'}`);
    } else {
      manager.name = profile.displayName;
      manager.avatarUrl = profile.pictureUrl;
      if (email) manager.email = email;
      await manager.save();
    }

    const { accessToken, refreshToken } = await issueTokens(manager);
    await eventLogService.logEvent({
      eventType: 'auth.login',
      actorId: manager._id.toString(),
      actorType: 'manager',
      details: { provider: 'line', name: manager.name },
    });
    redirectWithTokens(res, accessToken, refreshToken);
  } catch (error) {
    logger.error('LINE callback error:', error);
    res.redirect(`${config.clientUrl}/login?error=line_failed`);
  }
});

// ======================
// Token Refresh
// ======================
router.post('/refresh', async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      res.status(400).json({
        success: false,
        error: { message: 'Refresh token required', code: 'MISSING_TOKEN' },
      });
      return;
    }

    const payload = verifyRefreshToken(refreshToken);
    const manager = await Manager.findById(payload.id);

    if (!manager || manager.refreshToken !== refreshToken) {
      res.status(401).json({
        success: false,
        error: { message: 'Invalid refresh token', code: 'INVALID_REFRESH' },
      });
      return;
    }

    // Rotate tokens
    const tokens = await issueTokens(manager);
    res.json({ success: true, data: tokens });
  } catch (error) {
    res.status(401).json({
      success: false,
      error: { message: 'Invalid or expired refresh token', code: 'REFRESH_EXPIRED' },
    });
  }
});

// ======================
// Logout
// ======================
router.post('/logout', authenticate, async (req: Request, res: Response) => {
  try {
    await Manager.findByIdAndUpdate(req.jwtPayload!.id, { refreshToken: null });
    await eventLogService.logEvent({
      eventType: 'auth.logout',
      actorId: req.jwtPayload!.id,
      actorType: 'manager',
    });
    res.json({ success: true, data: { message: 'Logged out successfully' } });
  } catch (error) {
    logger.error('Logout error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Logout failed', code: 'LOGOUT_FAILED' },
    });
  }
});

// ======================
// Get Current User
// ======================
router.get('/me', authenticate, async (req: Request, res: Response) => {
  try {
    const manager = await Manager.findById(req.jwtPayload!.id).select('-refreshToken -oauthId');

    if (!manager) {
      res.status(404).json({
        success: false,
        error: { message: 'User not found', code: 'NOT_FOUND' },
      });
      return;
    }

    res.json({ success: true, data: manager });
  } catch (error) {
    logger.error('Get me error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to fetch profile', code: 'INTERNAL_ERROR' },
    });
  }
});

// ======================
// Test Login (E2E only)
// ======================
if (config.nodeEnv === 'test') {
  router.post('/test-login', async (req: Request, res: Response) => {
    try {
      const { email } = req.body;
      if (!email) {
        res.status(400).json({
          success: false,
          error: { message: 'Email required', code: 'MISSING_EMAIL' },
        });
        return;
      }

      const manager = await Manager.findOne({ email });
      if (!manager) {
        res.status(404).json({
          success: false,
          error: { message: 'User not found', code: 'NOT_FOUND' },
        });
        return;
      }

      const { accessToken, refreshToken } = await issueTokens(manager);
      res.json({ success: true, data: { accessToken, refreshToken } });
    } catch (error) {
      logger.error('Test login error:', error);
      res.status(500).json({
        success: false,
        error: { message: 'Test login failed', code: 'INTERNAL_ERROR' },
      });
    }
  });
}

export default router;
