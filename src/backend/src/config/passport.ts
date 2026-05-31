import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { OIDCStrategy } from 'passport-azure-ad';
import { config } from './index';
import { Manager, IManagerDocument } from '../models/Manager';
import { logger } from '../utils/logger';

type OAuthProvider = 'google' | 'azure' | 'line';

async function findOrCreateManager(
  provider: OAuthProvider,
  oauthId: string,
  profile: { email: string; name: string; avatarUrl?: string }
): Promise<IManagerDocument> {
  let manager = await Manager.findOne({ oauthProvider: provider, oauthId });

  if (!manager) {
    // First user becomes admin and auto-approved
    const managerCount = await Manager.countDocuments();
    const isFirstUser = managerCount === 0;
    const role = isFirstUser ? 'admin' : 'user';
    const status = isFirstUser ? 'approved' : 'pending';

    manager = await Manager.create({
      email: profile.email,
      name: profile.name,
      avatarUrl: profile.avatarUrl,
      oauthProvider: provider,
      oauthId,
      role,
      status,
    });

    logger.info(`New manager created: ${profile.email} (${provider}) with role: ${role}, status: ${status}`);
  } else {
    // Update profile info on each login
    manager.name = profile.name;
    manager.avatarUrl = profile.avatarUrl;
    await manager.save();
  }

  return manager;
}

export function configurePassport(): void {
  // --- Google OAuth 2.0 ---
  if (config.oauth.google.clientId) {
    passport.use(
      new GoogleStrategy(
        {
          clientID: config.oauth.google.clientId,
          clientSecret: config.oauth.google.clientSecret,
          callbackURL: config.oauth.google.callbackUrl,
        },
        async (_accessToken, _refreshToken, profile, done) => {
          try {
            const email = profile.emails?.[0]?.value || '';
            const manager = await findOrCreateManager('google', profile.id, {
              email,
              name: profile.displayName,
              avatarUrl: profile.photos?.[0]?.value,
            });
            done(null, manager);
          } catch (error) {
            done(error as Error);
          }
        }
      )
    );
    logger.info('Google OAuth strategy configured');
  }

  // --- Azure AD OAuth 2.0 ---
  if (config.oauth.azure.clientId) {
    passport.use(
      new OIDCStrategy(
        {
          identityMetadata: `https://login.microsoftonline.com/${config.oauth.azure.tenantId}/v2.0/.well-known/openid-configuration`,
          clientID: config.oauth.azure.clientId,
          clientSecret: config.oauth.azure.clientSecret,
          responseType: 'code',
          responseMode: 'query',
          redirectUrl: config.oauth.azure.callbackUrl,
          allowHttpForRedirectUrl: config.nodeEnv === 'development',
          scope: ['profile', 'email', 'openid'],
        },
        async (_iss: string, _sub: string, profile: any, _accessToken: string, _refreshToken: string, done: any) => {
          try {
            const email = profile._json?.email || profile.upn || '';
            const manager = await findOrCreateManager('azure', profile.oid, {
              email,
              name: profile.displayName || '',
              avatarUrl: undefined,
            });
            done(null, manager);
          } catch (error) {
            done(error as Error);
          }
        }
      )
    );
    logger.info('Azure AD OAuth strategy configured');
  }

  // --- LINE OAuth 2.0 (Custom Strategy) ---
  // LINE uses a standard OAuth 2.0 flow handled manually in the auth routes
  // since there's no official passport-line strategy that's well-maintained.
  // See src/routes/auth.ts for the LINE OAuth implementation.

  passport.serializeUser((user: any, done) => {
    done(null, user._id);
  });

  passport.deserializeUser(async (id: string, done) => {
    try {
      const manager = await Manager.findById(id);
      done(null, manager);
    } catch (error) {
      done(error);
    }
  });
}
