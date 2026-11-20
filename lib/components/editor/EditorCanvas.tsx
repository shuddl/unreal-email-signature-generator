import { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import type { SignatureConfig } from '../../html-generator/types';
import { generateSignatureHTML } from '../../html-generator';
import { colors, spacing } from '../../constants/design';

// ─── Color aliases (mapped from design tokens) ───────────────────────────────

const C = {
  labelColor: colors.fgSecondary,
  border: colors.border,
} as const;

interface EditorCanvasProps {
  config: SignatureConfig | null;
}

const PLACEHOLDER_HTML = `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
  <style>
    body {
      display: flex;
      justify-content: center;
      align-items: center;
      height: 100vh;
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      color: #94A3B8;
      background: #F8FAFC;
    }
  </style>
</head>
<body>
  <p>Add blocks to see a preview</p>
</body>
</html>
`;

function wrapHTML(bodyHTML: string): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
  <style>
    body {
      margin: 0;
      padding: 16px;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      background: #FFFFFF;
    }
  </style>
</head>
<body>
  ${bodyHTML}
</body>
</html>
`;
}

const DEBOUNCE_MS = 300;

export function EditorCanvas({ config }: EditorCanvasProps) {
  const webViewRef = useRef<WebView>(null);
  const [debouncedConfig, setDebouncedConfig] = useState(config);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedConfig(config), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [config]);

  const htmlContent = useMemo(() => {
    if (!debouncedConfig) return PLACEHOLDER_HTML;

    const hasEnabledBlocks = debouncedConfig.blocks.some((b) => b.enabled);
    if (!hasEnabledBlocks) return PLACEHOLDER_HTML;

    // Strip tracking from preview
    const previewConfig: SignatureConfig = {
      layout: debouncedConfig.layout,
      blocks: debouncedConfig.blocks,
      styles: debouncedConfig.styles,
    };

    const { html } = generateSignatureHTML(previewConfig);
    return wrapHTML(html);
  }, [debouncedConfig]);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Preview</Text>
      <View style={styles.webViewContainer}>
        <WebView
          ref={webViewRef}
          source={{ html: htmlContent, baseUrl: 'https://localhost' }}
          style={styles.webView}
          scrollEnabled={true}
          scalesPageToFit={false}
          originWhitelist={['*']}
          onShouldStartLoadWithRequest={(request) => {
            // Allow initial HTML load, block mailto:/tel:/etc navigation
            if (request.url === 'about:blank' || request.url.startsWith('https://localhost'))
              return true;
            return false;
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    color: C.labelColor,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  webViewContainer: {
    flex: 1,
    marginHorizontal: spacing.md,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: C.border,
  },
  webView: {
    flex: 1,
    backgroundColor: colors.bg,
  },
});
