import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { IdentityForm } from '../../lib/components/editor/forms/IdentityForm';
import { ContactForm } from '../../lib/components/editor/forms/ContactForm';
import { SocialForm } from '../../lib/components/editor/forms/SocialForm';
import { HeadshotForm } from '../../lib/components/editor/forms/HeadshotForm';
import { CtaButtonForm } from '../../lib/components/editor/forms/CtaButtonForm';
import { colors as designColors } from '../../lib/constants/design';

describe('editor forms', () => {
  it('uses canonical input styling for identity fields', () => {
    const screen = render(
      <IdentityForm config={{ fullName: 'Ada Lovelace' }} onChange={() => undefined} />
    );

    const input = screen.getByTestId('identity-form-full-name');
    const style = StyleSheet.flatten(input.props.style);

    expect(style.borderRadius).toBe(0);
    expect(style.borderColor).toBe(designColors.border);
    expect(style.minHeight).toBe(44);
  });

  it('uses a touch-safe segmented control in contact form', () => {
    const onChange = jest.fn();
    const screen = render(<ContactForm config={{ layout: 'horizontal' }} onChange={onChange} />);

    const button = screen.getByTestId('contact-form-layout-horizontal');
    const style = StyleSheet.flatten(button.props.style);

    expect(style.borderRadius).toBe(0);
    expect(style.minHeight).toBe(44);

    fireEvent.press(button);
    expect(onChange).toHaveBeenCalledWith({ layout: 'horizontal' });
  });

  it('uses a touch-safe add link action in social form', () => {
    const onChange = jest.fn();
    const screen = render(<SocialForm config={{ links: [] }} onChange={onChange} />);

    const button = screen.getByTestId('social-form-add-link');
    const style = StyleSheet.flatten(button.props.style);

    expect(style.borderRadius).toBe(0);
    expect(style.minHeight).toBe(44);

    fireEvent.press(button);
    expect(onChange).toHaveBeenCalledWith({ links: [{ platform: '', url: '' }] });
  });

  it('uses a touch-safe shape selector in headshot form', () => {
    const screen = render(
      <HeadshotForm config={{ shape: 'circle' }} onChange={() => undefined} />
    );

    const button = screen.getByTestId('headshot-form-shape-circle');
    const style = StyleSheet.flatten(button.props.style);

    expect(style.borderRadius).toBe(0);
    expect(style.minHeight).toBe(44);
  });

  it('uses canonical input styling for CTA form fields', () => {
    const screen = render(
      <CtaButtonForm config={{ text: 'Book a Call' }} onChange={() => undefined} />
    );

    const input = screen.getByTestId('cta-button-form-text');
    const style = StyleSheet.flatten(input.props.style);

    expect(style.borderRadius).toBe(0);
    expect(style.borderColor).toBe(designColors.border);
    expect(style.minHeight).toBe(44);
  });
});
