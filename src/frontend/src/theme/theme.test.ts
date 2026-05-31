import { darkTheme } from './theme';

describe('theme touch-target CSS rules', () => {
  it('has @media (pointer: coarse) rule', () => {
    const overrides = (darkTheme.components?.MuiCssBaseline as any).styleOverrides;
    expect(overrides).toHaveProperty('@media (pointer: coarse)');
  });

  it('targets correct interactive elements', () => {
    const touchRule = (darkTheme.components?.MuiCssBaseline as any).styleOverrides['@media (pointer: coarse)'];
    const selectors = Object.keys(touchRule);
    expect(selectors.some(s => s.includes('button'))).toBe(true);
    expect(selectors.some(s => s.includes('[role="button"]'))).toBe(true);
    expect(selectors.some(s => s.includes('.MuiIconButton-root'))).toBe(true);
  });

  it('sets minHeight and minWidth to 44px', () => {
    const touchRule = (darkTheme.components?.MuiCssBaseline as any).styleOverrides['@media (pointer: coarse)'];
    const targetSelector = Object.keys(touchRule).find(s => s.includes('button') && s.includes('[role="button"]'));
    expect(targetSelector).toBeDefined();
    expect(touchRule[targetSelector!]).toMatchObject({ minHeight: '44px', minWidth: '44px' });
  });

  it('existing body safe-area rules remain unchanged', () => {
    const overrides = (darkTheme.components?.MuiCssBaseline as any).styleOverrides;
    expect(overrides.body).toMatchObject({
      paddingTop: 'env(safe-area-inset-top, 0px)',
      paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      paddingLeft: 'env(safe-area-inset-left, 0px)',
      paddingRight: 'env(safe-area-inset-right, 0px)',
    });
  });
});
