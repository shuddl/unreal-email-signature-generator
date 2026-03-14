import { StyleSheet } from 'react-native';
import { colors, radius, spacing, touchTarget, type } from '../../../constants/design';

export const editorFormStyles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  field: {
    gap: spacing.xs,
  },
  label: {
    ...type.caption,
    color: colors.fgSecondary,
  },
  input: {
    ...type.body,
    minHeight: touchTarget.min,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.none,
    paddingHorizontal: 10,
    paddingVertical: spacing.sm,
    color: colors.fg,
  },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.none,
    padding: 2,
    gap: 2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentBtn: {
    flex: 1,
    minHeight: touchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.none,
    paddingVertical: 6,
  },
  segmentBtnActive: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.coral,
  },
  segmentText: {
    ...type.caption,
    color: colors.fgSecondary,
  },
  segmentTextActive: {
    color: colors.coral,
    fontWeight: '700',
  },
  actionButton: {
    minHeight: touchTarget.min,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: radius.none,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionButtonText: {
    ...type.body,
    fontWeight: '600',
    color: colors.coral,
  },
  removeButton: {
    minWidth: touchTarget.min,
    minHeight: touchTarget.min,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: radius.none,
  },
  removeIcon: {
    fontSize: 14,
    color: colors.coral,
    fontWeight: '700',
  },
  emptyText: {
    ...type.body,
    color: colors.fgSecondary,
    textAlign: 'center',
    paddingVertical: spacing.md,
  },
});
