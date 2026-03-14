import React from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { TaskCard } from '../../lib/components/TaskCard';
import type { AgentTask } from '../../lib/types/agent';
import { colors as designColors } from '../../lib/constants/design';

const baseTask: AgentTask = {
  id: 'task-1',
  userId: 'user-1',
  type: 'recommendation',
  title: 'Rotate CTA copy',
  description: 'Ship the stronger CTA copy to the current active signature.',
  status: 'pending',
  priority: 4,
  payload: {},
  createdAt: '2026-03-13T10:00:00.000Z',
  updatedAt: '2026-03-13T10:00:00.000Z',
};

describe('TaskCard', () => {
  it('uses canonical surface styling and touch-target actions for pending tasks', () => {
    const onApprove = jest.fn();
    const onReject = jest.fn();
    const { getByTestId, UNSAFE_getAllByType } = render(
      <TaskCard task={baseTask} onApprove={onApprove} onReject={onReject} />
    );

    const card = getByTestId('task-card');
    const cardStyle = StyleSheet.flatten(card.props.style);
    const [rejectButton, approveButton] = UNSAFE_getAllByType(TouchableOpacity);
    const rejectStyle = StyleSheet.flatten(rejectButton.props.style);
    const approveStyle = StyleSheet.flatten(approveButton.props.style);

    expect(cardStyle.backgroundColor).toBe(designColors.surface);
    expect(cardStyle.borderRadius).toBe(0);
    expect(rejectStyle.borderRadius).toBe(0);
    expect(rejectStyle.minHeight).toBe(44);
    expect(approveStyle.borderRadius).toBe(0);
    expect(approveStyle.minHeight).toBe(44);

    fireEvent.press(rejectButton);
    fireEvent.press(approveButton);

    expect(onReject).toHaveBeenCalledWith(baseTask.id);
    expect(onApprove).toHaveBeenCalledWith(baseTask.id);
  });
});
