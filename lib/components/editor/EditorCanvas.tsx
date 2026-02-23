import { useMemo, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import { WebView } from 'react-native-webview';
import type { SignatureConfig } from '../../html-generator/types';
import { generateSignatureHTML } from '../../html-generator';
import { spacing } from '../../constants/theme';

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

export function EditorCanvas({ config }: EditorCanvasProps) {
  const webViewRef = useRef<WebView>(null);

  const htmlContent = useMemo(() => {
    if (!config) return PLACEHOLDER_HTML;

    const hasEnabledBlocks = config.blocks.some((b) => b.enabled);
    if (!hasEnabledBlocks) return PLACEHOLDER_HTML;

    // Strip tracking from preview
    const previewConfig: SignatureConfig = {
      layout: config.layout,
      blocks: config.blocks,
      styles: config.styles,
    };

    const { html } = generateSignatureHTML(previewConfig);
    return wrapHTML(html);
  }, [config]);

  return (
    <View style={styles.container}>
      <Text variant="labelMedium" style={styles.label}>
        Preview
      </Text>
      <View style={styles.webViewContainer}>
        <WebView
          ref={webViewRef}
          source={{ html: htmlContent }}
          style={styles.webView}
          scrollEnabled={true}
          scalesPageToFit={false}
          originWhitelist={['*']}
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
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    color: '#64748B',
  },
  webViewContainer: {
    flex: 1,
    marginHorizontal: spacing.md,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  webView: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
});
