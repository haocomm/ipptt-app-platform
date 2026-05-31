'use client';

import { useState } from 'react';
import {
  Paper,
  Typography,
  TextField,
  Button,
  Box,
  Chip,
  CircularProgress,
  Alert,
  IconButton,
  InputAdornment,
} from '@mui/material';
import {
  Save as SaveIcon,
  Send as SendIcon,
  Visibility,
  VisibilityOff,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { telegramFormSchema, type TelegramFormValues } from '@/lib/schemas/telegramSettings';
import { useTelegramSettings } from '@/lib/hooks/useTelegramSettings';

export function TelegramSettingsCard() {
  const {
    config,
    loading,
    saving,
    testing,
    error,
    success,
    save,
    testConnection,
    refresh,
    clearFeedback,
    wasConfigured,
  } = useTelegramSettings();

  const [showToken, setShowToken] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors, isDirty },
    watch,
  } = useForm<TelegramFormValues>({
    resolver: zodResolver(telegramFormSchema),
    defaultValues: { botToken: '', chatId: '', isEnabled: true },
    mode: 'onChange',
  });

  // TG-01 clear/disable dirty-tracking: When config was previously configured,
  // empty form fields represent a meaningful change (admin intends to clear).
  // The Save button is enabled when wasConfigured is true because the admin
  // loading previously-configured settings needs to be able to save a clear action.

  const currentBotToken = watch('botToken');
  const currentChatId = watch('chatId');
  const hasFormValues = currentBotToken.length > 0 || currentChatId.length > 0;

  const onSubmit = async (values: TelegramFormValues) => {
    const botToken = values.botToken.trim();
    const chatId = values.chatId.trim();
    const isEnabled = botToken.length > 0 && chatId.length > 0;

    await save(botToken, chatId, isEnabled);
  };

  const handleTest = async () => {
    if (!currentBotToken || !currentChatId) return;
    await testConnection(currentBotToken, currentChatId);
  };

  if (loading) {
    return (
      <Paper variant="outlined" sx={{ p: 3, maxWidth: 500 }}>
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress />
        </Box>
      </Paper>
    );
  }

  return (
    <Paper variant="outlined" sx={{ p: 3, maxWidth: 500 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
        <Typography variant="h6">Telegram Configuration</Typography>
        {config?.configured && config?.lastFour ? (
          <Chip
            label={`Connected (...${config.lastFour.slice(-4)})`}
            color="success"
            size="small"
          />
        ) : (
          <Chip label="Not configured" color="default" size="small" />
        )}
      </Box>

      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Configure a Telegram bot to receive geofence alerts. Credentials are encrypted at rest.
      </Typography>

      {error && (
        <Alert severity="error" onClose={() => clearFeedback()} sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {success && (
        <Alert severity="success" onClose={() => clearFeedback()} sx={{ mb: 2 }}>
          {success}
        </Alert>
      )}

      <form onSubmit={handleSubmit(onSubmit)}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Controller
            name="botToken"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Bot Token"
                type={showToken ? 'text' : 'password'}
                error={!!errors.botToken}
                helperText={errors.botToken?.message || 'Enter the token from @BotFather'}
                fullWidth
                size="small"
                disabled={saving || testing}
                slotProps={{
                  input: {
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton
                          onClick={() => setShowToken(!showToken)}
                          edge="end"
                          size="small"
                          tabIndex={-1}
                          aria-label="Toggle bot token visibility"
                        >
                          {showToken ? <VisibilityOff /> : <Visibility />}
                        </IconButton>
                      </InputAdornment>
                    ),
                  },
                }}
              />
            )}
          />

          <Controller
            name="chatId"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Chat ID"
                error={!!errors.chatId}
                helperText={errors.chatId?.message || 'Numeric ID (e.g., -1001234567890)'}
                fullWidth
                size="small"
                disabled={saving || testing}
              />
            )}
          />

          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
            <Button
              variant="outlined"
              size="small"
              startIcon={<SendIcon />}
              onClick={handleTest}
              disabled={!hasFormValues || testing || saving}
            >
              {testing ? 'Testing...' : 'Test Connection'}
            </Button>
            <Button
              type="submit"
              variant="contained"
              size="small"
              startIcon={<SaveIcon />}
              disabled={saving || testing || !(isDirty || wasConfigured)}
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </Button>
          </Box>
        </Box>
      </form>
    </Paper>
  );
}
