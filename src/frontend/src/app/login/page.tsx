'use client';

import { Box, Button, Card, CardContent, Typography, Alert, Stack, Divider } from '@mui/material';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

function LoginContent() {
  const searchParams = useSearchParams();
  const error = searchParams.get('error');

  const errorMessages: Record<string, string> = {
    google_failed: 'Google authentication failed. Please try again.',
    azure_failed: 'Azure AD authentication failed. Please try again.',
    line_failed: 'LINE authentication failed. Please try again.',
    auth_failed: 'Authentication failed. Please try again.',
    line_no_code: 'LINE authentication was cancelled.',
  };

  return (
    <Box
      sx={{
        minHeight: '100dvh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: 'background.default',
        p: 2,
      }}
    >
      <Card sx={{ maxWidth: 420, width: '100%' }}>
        <CardContent sx={{ p: 4 }}>
          <Box sx={{ textAlign: 'center', mb: 4 }}>
            <Typography variant="h4" fontWeight={700} color="primary" gutterBottom>
              IPPTT
            </Typography>
            <Typography variant="body1" color="text.secondary">
              Web Management Dashboard
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Mumble / Traccar / Talkkonnect
            </Typography>
          </Box>

          {error && (
            <Alert severity="error" sx={{ mb: 3 }}>
              {errorMessages[error] || 'An error occurred during authentication.'}
            </Alert>
          )}

          <Typography variant="body2" color="text.secondary" sx={{ mb: 2, textAlign: 'center' }}>
            Sign in with your identity provider
          </Typography>

          <Stack spacing={2}>
            <Button
              variant="contained"
              fullWidth
              size="large"
              component="a"
              href="/api/auth/google"
              sx={{
                bgcolor: '#4285F4',
                '&:hover': { bgcolor: '#3367D6' },
                py: 1.5,
              }}
            >
              Continue with Google
            </Button>

            <Button
              variant="contained"
              fullWidth
              size="large"
              component="a"
              href="/api/auth/azure"
              sx={{
                bgcolor: '#00A4EF',
                '&:hover': { bgcolor: '#0078D4' },
                py: 1.5,
              }}
            >
              Continue with Microsoft
            </Button>

            <Button
              variant="contained"
              fullWidth
              size="large"
              component="a"
              href="/api/auth/line"
              sx={{
                bgcolor: '#06C755',
                '&:hover': { bgcolor: '#05A847' },
                py: 1.5,
              }}
            >
              Continue with LINE
            </Button>
          </Stack>

          <Divider sx={{ my: 3 }} />

          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center' }}>
            Access is restricted to authorized administrators.
            <br />
            Contact your system admin if you need access.
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginContent />
    </Suspense>
  );
}
