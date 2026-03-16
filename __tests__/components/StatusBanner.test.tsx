import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { StatusBanner } from '../../components/ui/StatusBanner';

describe('StatusBanner', () => {
  it('renders eyebrow, title, and body copy', () => {
    const screen = render(
      <StatusBanner
        variant="error"
        eyebrow="Login issue"
        title="Unable to sign in"
        body="Check your password and try again."
      />
    );

    expect(screen.getByText('Login issue')).toBeTruthy();
    expect(screen.getByText('Unable to sign in')).toBeTruthy();
    expect(screen.getByText('Check your password and try again.')).toBeTruthy();
  });

  it('renders an optional action CTA', () => {
    const onAction = jest.fn();
    const screen = render(
      <StatusBanner
        variant="success"
        title="Profile updated"
        actionLabel="View profile"
        onAction={onAction}
      />
    );

    fireEvent.press(screen.getByText('VIEW PROFILE'));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
