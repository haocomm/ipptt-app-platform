declare module 'passport-azure-ad' {
  import { Strategy } from 'passport';

  interface IOIDCStrategyOption {
    identityMetadata: string;
    clientID: string;
    clientSecret: string;
    responseType: string;
    responseMode: string;
    redirectUrl: string;
    allowHttpForRedirectUrl?: boolean;
    scope?: string[];
  }

  class OIDCStrategy extends Strategy {
    constructor(options: IOIDCStrategyOption, verify: (...args: any[]) => void);
  }
}
