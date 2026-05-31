import { render, fireEvent, waitFor, act } from '@testing-library/react';
import { TelegramSettingsCard } from './TelegramSettingsCard';

const mockSave = jest.fn();
const mockTestConnection = jest.fn();
const mockRefresh = jest.fn();
const mockClearFeedback = jest.fn();

// Use a mutable mock state that tests can override
let mockHookState: any = {
  config: { configured: false, lastFour: null, isEnabled: true, hasChatId: false },
  loading: false,
  saving: false,
  testing: false,
  error: null,
  success: null,
  save: mockSave,
  testConnection: mockTestConnection,
  refresh: mockRefresh,
  clearFeedback: mockClearFeedback,
  wasConfigured: false,
};

jest.mock('@/lib/hooks/useTelegramSettings', () => ({
  useTelegramSettings: () => mockHookState,
}));

describe('TelegramSettingsCard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset to default state
    mockHookState = {
      config: { configured: false, lastFour: null, isEnabled: true, hasChatId: false },
      loading: false,
      saving: false,
      testing: false,
      error: null,
      success: null,
      save: mockSave,
      testConnection: mockTestConnection,
      refresh: mockRefresh,
      clearFeedback: mockClearFeedback,
      wasConfigured: false,
    };
  });

  it('renders form with bot token and chat ID inputs', () => {
    const { getByLabelText } = render(<TelegramSettingsCard />);

    // Use getAllByLabelText since MUI renders label twice (label + legend in fieldset)
    expect(getByLabelText('Bot Token')).toBeInTheDocument();
    expect(getByLabelText('Chat ID')).toBeInTheDocument();
  });

  it("shows 'Not configured' chip when no config exists", () => {
    const { getByText } = render(<TelegramSettingsCard />);

    expect(getByText('Not configured')).toBeInTheDocument();
  });

  it("shows 'Connected' chip when config exists", () => {
    mockHookState = {
      ...mockHookState,
      config: { configured: true, lastFour: '...aBcD', isEnabled: true, hasChatId: true },
      wasConfigured: true,
    };

    const { getByText } = render(<TelegramSettingsCard />);

    expect(getByText('Connected (...aBcD)')).toBeInTheDocument();
  });

  it('shows loading state as CircularProgress', () => {
    mockHookState = {
      ...mockHookState,
      config: null,
      loading: true,
    };

    const { container } = render(<TelegramSettingsCard />);
    const circularProgress = container.querySelector('.MuiCircularProgress-root');
    expect(circularProgress).toBeInTheDocument();
  });

  it('disables Save Settings button when form is pristine and wasConfigured is false', () => {
    const { getByText } = render(<TelegramSettingsCard />);

    const saveButton = getByText('Save Settings').closest('button');
    expect(saveButton).toBeDisabled();
  });

  it('enables Save Settings button when wasConfigured is true', async () => {
    mockHookState = {
      ...mockHookState,
      config: { configured: true, lastFour: '...aBcD', isEnabled: true, hasChatId: true },
      wasConfigured: true,
    };

    const { getByText } = render(<TelegramSettingsCard />);

    // The wasConfigured dirty-tracking useEffect fires asynchronously after render.
    // Flush microtasks to let the effect + reset + setValue complete.
    await act(async () => {
      await Promise.resolve();
    });

    const saveButton = getByText('Save Settings').closest('button');
    await waitFor(() => {
      expect(saveButton).not.toBeDisabled();
    });
  });

  it('shows inline validation error for invalid bot token', async () => {
    const { getByLabelText, findByText } = render(<TelegramSettingsCard />);

    const botTokenInput = getByLabelText('Bot Token');
    fireEvent.change(botTokenInput, { target: { value: 'invalid' } });

    const errorText = await findByText(/Invalid token format/i);
    expect(errorText).toBeInTheDocument();
  });

  it('shows inline validation error for invalid chat ID', async () => {
    const { getByLabelText, findByText } = render(<TelegramSettingsCard />);

    const chatIdInput = getByLabelText('Chat ID');
    fireEvent.change(chatIdInput, { target: { value: 'not-a-number' } });

    const errorText = await findByText(/Chat ID must be a numeric string/i);
    expect(errorText).toBeInTheDocument();
  });

  it('calls testConnection when Test Connection clicked with valid values', async () => {
    const { getByText, getByLabelText } = render(<TelegramSettingsCard />);

    fireEvent.change(getByLabelText('Bot Token'), { target: { value: '123456:ABC-defGHIjklMNOpqrsTUVwxyzabc' } });
    fireEvent.change(getByLabelText('Chat ID'), { target: { value: '-1001234567890' } });

    const testButton = getByText('Test Connection');
    fireEvent.click(testButton);

    await waitFor(() => {
      expect(mockTestConnection).toHaveBeenCalled();
    });
  });

  it('displays error Alert when error state is set', () => {
    mockHookState = {
      ...mockHookState,
      error: 'Connection test failed',
    };

    const { getByText } = render(<TelegramSettingsCard />);

    expect(getByText('Connection test failed')).toBeInTheDocument();
  });

  it('displays success Alert when success state is set', () => {
    mockHookState = {
      ...mockHookState,
      success: 'Settings saved',
    };

    const { getByText } = render(<TelegramSettingsCard />);

    expect(getByText('Settings saved')).toBeInTheDocument();
  });
});
