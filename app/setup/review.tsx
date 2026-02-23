import { useCallback } from 'react';
import { View, ScrollView, StyleSheet, Image } from 'react-native';
import { Text, Button, Card, useTheme } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useEnrichmentStore } from '../../lib/stores/enrichment';
import { useSignatureStore } from '../../lib/stores/signatures';
import { buildSignatureFromEnrichment } from '../../lib/enrichment/build-signature';
import { spacing, borderRadius } from '../../lib/constants/theme';

export default function EnrichmentReviewScreen() {
  const theme = useTheme();
  const router = useRouter();
  const result = useEnrichmentStore((s) => s.result);
  const { createSignature, updateSignature } = useSignatureStore();

  const handleCreateSignature = useCallback(async () => {
    if (!result) return;

    const config = buildSignatureFromEnrichment(result);
    const sigName = result.company.name
      ? `${result.company.name} Signature`
      : 'My Signature';

    const id = await createSignature(sigName);
    await updateSignature(id, config);
    router.replace(`/editor/${id}`);
  }, [result, createSignature, updateSignature, router]);

  const handleSkip = useCallback(() => {
    router.replace('/(tabs)/signatures');
  }, [router]);

  if (!result) {
    router.replace('/setup');
    return null;
  }

  const { company, individual } = result;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text variant="headlineSmall" style={styles.title}>
        Here's what we found
      </Text>

      {/* Company Info */}
      <Card style={styles.card}>
        <Card.Title title="Company" />
        <Card.Content>
          {company.logoUrl && (
            <Image
              source={{ uri: company.logoUrl }}
              style={styles.logo}
              resizeMode="contain"
            />
          )}
          {company.name && (
            <Text variant="titleMedium">{company.name}</Text>
          )}
          {company.description && (
            <Text variant="bodyMedium" style={styles.description}>
              {company.description}
            </Text>
          )}
          <Text variant="bodySmall" style={styles.website}>
            {company.website}
          </Text>
        </Card.Content>
      </Card>

      {/* Social Links */}
      {company.socialLinks.length > 0 && (
        <Card style={styles.card}>
          <Card.Title title="Social Links" />
          <Card.Content>
            {company.socialLinks.map((link, i) => (
              <View key={`${link.platform}-${link.url}`} style={styles.socialRow}>
                <Text variant="bodyMedium" style={styles.platform}>
                  {link.platform}
                </Text>
                <Text variant="bodySmall" style={styles.url} numberOfLines={1}>
                  {link.url}
                </Text>
              </View>
            ))}
          </Card.Content>
        </Card>
      )}

      {/* Personal */}
      <Card style={styles.card}>
        <Card.Title title="Personal" />
        <Card.Content>
          {individual.headshotUrl && (
            <Image
              source={{ uri: individual.headshotUrl }}
              style={styles.headshot}
            />
          )}
          <Text variant="bodyMedium">{individual.email}</Text>
          {company.phone && (
            <Text variant="bodyMedium">{company.phone}</Text>
          )}
        </Card.Content>
      </Card>

      {/* Brand Colors */}
      {company.brandColors.primary && (
        <Card style={styles.card}>
          <Card.Title title="Brand Colors" />
          <Card.Content style={styles.colorsRow}>
            <View
              style={[styles.colorSwatch, { backgroundColor: company.brandColors.primary }]}
            />
            <Text variant="bodyMedium">{company.brandColors.primary}</Text>
          </Card.Content>
        </Card>
      )}

      <Button
        mode="contained"
        onPress={handleCreateSignature}
        style={styles.createButton}
      >
        Create My Signature
      </Button>
      <Button mode="text" onPress={handleSkip} style={styles.skipButton}>
        Edit Manually Instead
      </Button>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  title: {
    textAlign: 'center',
    marginBottom: spacing.lg,
    marginTop: spacing.xl,
  },
  card: {
    marginBottom: spacing.md,
    borderRadius: borderRadius.md,
  },
  logo: {
    width: 80,
    height: 80,
    marginBottom: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  description: {
    color: '#64748B',
    marginTop: spacing.xs,
  },
  website: {
    color: '#94A3B8',
    marginTop: spacing.xs,
  },
  socialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  platform: {
    width: 80,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  url: {
    flex: 1,
    color: '#64748B',
  },
  headshot: {
    width: 64,
    height: 64,
    borderRadius: 32,
    marginBottom: spacing.sm,
  },
  colorsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  colorSwatch: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  createButton: {
    marginTop: spacing.lg,
    borderRadius: borderRadius.sm,
    paddingVertical: spacing.xs,
  },
  skipButton: {
    marginTop: spacing.sm,
  },
});
